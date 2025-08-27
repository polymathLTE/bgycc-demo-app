"use client"

import type React from "react"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { AlertCircle, Mic, Upload, Save, Send, Clock } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useEffect, useRef, useCallback } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface SubmissionData {
  profile: {
    pathway: string
  }
  progress: {
    cycle_number: number
    day_number: number
  }
  pathway: {
    requires_voice_notes: boolean
    min_voice_duration_seconds: number
  }
  draft: {
    content: string
    char_count: number
  } | null
}

export default function SubmitReportPage() {
  const [data, setData] = useState<SubmissionData | null>(null)
  const [content, setContent] = useState("")
  const [charCount, setCharCount] = useState(0)
  const [audioFile, setAudioFile] = useState<File | null>(null)
  const [audioDuration, setAudioDuration] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [pasteDetected, setPasteDetected] = useState(false)
  const [typingStartTime, setTypingStartTime] = useState<number | null>(null)
  const [typingEndTime, setTypingEndTime] = useState<number | null>(null)

  const router = useRouter()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout>()

  // Auto-save functionality
  const saveAsDraft = useCallback(
    async (contentToSave: string, charCountToSave: number) => {
      if (!contentToSave.trim()) return

      setIsSaving(true)
      const supabase = createClient()

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) return

        const typingDuration = typingStartTime && typingEndTime ? typingEndTime - typingStartTime : 0

        await supabase.from("report_drafts").upsert({
          user_id: user.id,
          content: contentToSave,
          char_count: charCountToSave,
          typing_duration_ms: typingDuration,
        })
      } catch (error) {
        console.error("Auto-save failed:", error)
      } finally {
        setIsSaving(false)
      }
    },
    [typingStartTime, typingEndTime],
  )

  // Handle content changes with auto-save
  const handleContentChange = (value: string) => {
    setContent(value)
    setCharCount(value.length)

    // Track typing timing
    if (!typingStartTime && value.length > 0) {
      setTypingStartTime(Date.now())
    }
    if (value.length > 0) {
      setTypingEndTime(Date.now())
    }

    // Clear existing timeout and set new one
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current)
    }

    autoSaveTimeoutRef.current = setTimeout(() => {
      saveAsDraft(value, value.length)
    }, 2000) // Auto-save after 2 seconds of inactivity
  }

  // Handle paste events
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault()
    setPasteDetected(true)
    setError("Copy-paste is not allowed. Please type your report manually to ensure authenticity.")
  }

  // Handle audio file upload
  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Validate file type
    const allowedTypes = ["audio/mp3", "audio/m4a", "audio/webm", "audio/wav"]
    if (!allowedTypes.includes(file.type)) {
      setError("Please upload an audio file (MP3, M4A, WebM, or WAV)")
      return
    }

    // Get audio duration
    const audio = new Audio()
    audio.src = URL.createObjectURL(file)
    audio.addEventListener("loadedmetadata", () => {
      const duration = Math.floor(audio.duration)
      setAudioDuration(duration)

      if (data?.pathway.requires_voice_notes && duration < data.pathway.min_voice_duration_seconds) {
        setError(
          `Voice note must be at least ${Math.floor(data.pathway.min_voice_duration_seconds / 60)} minutes long. Current duration: ${Math.floor(duration / 60)}m ${duration % 60}s`,
        )
        setAudioFile(null)
        setAudioDuration(null)
      } else {
        setAudioFile(file)
        setError(null)
      }
    })
  }

  // Submit report
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!data) return

    setIsSubmitting(true)
    setError(null)

    // Validation
    if (charCount < 350) {
      setError("Report must be at least 350 characters long")
      setIsSubmitting(false)
      return
    }

    if (pasteDetected) {
      setError("Please retype your report without copying and pasting")
      setIsSubmitting(false)
      return
    }

    if (data.pathway.requires_voice_notes && !audioFile) {
      setError("Voice note is required for your pathway")
      setIsSubmitting(false)
      return
    }

    const supabase = createClient()

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()

      if (!user) throw new Error("Not authenticated")

      let audioUrl = null

      // Upload audio file if provided
      if (audioFile) {
        const fileName = `${user.id}/${Date.now()}-${audioFile.name}`
        const { data: uploadData, error: uploadError } = await supabase.storage
          .from("audio-reports")
          .upload(fileName, audioFile)

        if (uploadError) throw uploadError

        const { data: urlData } = supabase.storage.from("audio-reports").getPublicUrl(uploadData.path)
        audioUrl = urlData.publicUrl
      }

      // Calculate typing duration
      const typingDuration = typingStartTime && typingEndTime ? typingEndTime - typingStartTime : 0

      // Submit report
      const { error: submitError } = await supabase.rpc("submit_daily_report", {
        report_content: content,
        report_char_count: charCount,
        report_typing_duration_ms: typingDuration,
        report_paste_detected: pasteDetected,
        report_audio_url: audioUrl,
        report_audio_duration_seconds: audioDuration,
      })

      if (submitError) throw submitError

      // Clear draft
      await supabase.from("report_drafts").delete().eq("user_id", user.id)

      setSuccess("Report submitted successfully!")
      setTimeout(() => {
        router.push("/dashboard")
      }, 2000)
    } catch (error) {
      console.error("Submission error:", error)
      setError(error instanceof Error ? error.message : "Failed to submit report")
    } finally {
      setIsSubmitting(false)
    }
  }

  useEffect(() => {
    const fetchData = async () => {
      const supabase = createClient()

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) {
          router.push("/auth/login")
          return
        }

        // Check if already submitted today
        const today = new Date().toISOString().split("T")[0]
        const { data: todayReport } = await supabase
          .from("reports")
          .select("id")
          .eq("user_id", user.id)
          .gte("created_at", today)
          .single()

        if (todayReport) {
          router.push("/dashboard")
          return
        }

        // Fetch user data
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("pathway")
          .eq("id", user.id)
          .single()

        if (profileError) throw profileError

        const { data: progress, error: progressError } = await supabase
          .from("user_progress")
          .select("cycle_number, day_number")
          .eq("user_id", user.id)
          .single()

        if (progressError) throw progressError

        const { data: pathway, error: pathwayError } = await supabase
          .from("pathways")
          .select("requires_voice_notes, min_voice_duration_seconds")
          .eq("name", profile.pathway)
          .single()

        if (pathwayError) throw pathwayError

        // Load draft if exists
        const { data: draft } = await supabase
          .from("report_drafts")
          .select("content, char_count")
          .eq("user_id", user.id)
          .single()

        if (draft?.content) {
          setContent(draft.content)
          setCharCount(draft.char_count)
        }

        setData({
          profile,
          progress,
          pathway,
          draft,
        })
      } catch (error) {
        console.error("Error fetching data:", error)
        setError(error instanceof Error ? error.message : "Failed to load page")
      } finally {
        setIsLoading(false)
      }
    }

    fetchData()

    // Cleanup timeout on unmount
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current)
      }
    }
  }, [router])

  if (isLoading) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  if (!data) return null

  const isValid = charCount >= 350 && !pasteDetected && (!data.pathway.requires_voice_notes || audioFile)

  return (
    <div className="min-h-svh w-full p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <Badge variant="outline">Cycle {data.progress.cycle_number}</Badge>
            <Badge variant="secondary">Day {data.progress.day_number}</Badge>
          </div>
          <h1 className="text-3xl font-bold">Submit Your Daily Report</h1>
          <p className="text-muted-foreground">
            Share your reflections, insights, and progress from today's reading and activities.
          </p>
        </div>

        {/* Progress */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Your Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex justify-between text-sm">
                <span>Day {data.progress.day_number} of 30</span>
                <span>{Math.round((data.progress.day_number / 30) * 100)}% Complete</span>
              </div>
              <Progress value={(data.progress.day_number / 30) * 100} className="h-2" />
            </div>
          </CardContent>
        </Card>

        {/* Report Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                Written Report
                <Badge variant={charCount >= 350 ? "default" : "secondary"} className="text-xs">
                  {charCount}/350 min
                </Badge>
              </CardTitle>
              <CardDescription>
                Write your thoughts, reflections, and insights from today's reading. Minimum 350 characters required.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="content">Your Report</Label>
                <Textarea
                  ref={textareaRef}
                  id="content"
                  placeholder="Share your thoughts, insights, and reflections from today's reading and activities..."
                  value={content}
                  onChange={(e) => handleContentChange(e.target.value)}
                  onPaste={handlePaste}
                  className="min-h-[200px] resize-none"
                  disabled={isSubmitting}
                />
              </div>

              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <div className="flex items-center gap-4">
                  <span className={charCount >= 350 ? "text-green-600" : "text-orange-600"}>
                    {charCount} characters
                  </span>
                  {isSaving && (
                    <div className="flex items-center gap-1">
                      <Save className="w-3 h-3 animate-pulse" />
                      <span>Saving draft...</span>
                    </div>
                  )}
                </div>
                {data.draft && (
                  <span className="text-xs">
                    Draft restored from {new Date(data.draft.created_at).toLocaleString()}
                  </span>
                )}
              </div>

              {pasteDetected && (
                <Alert>
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription>
                    Copy-paste detected. Please type your report manually to ensure authenticity and personal
                    reflection.
                  </AlertDescription>
                </Alert>
              )}
            </CardContent>
          </Card>

          {/* Voice Note Upload */}
          {data.pathway.requires_voice_notes && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Mic className="w-5 h-5" />
                  Voice Note
                  <Badge variant={audioFile ? "default" : "secondary"} className="text-xs">
                    {Math.floor(data.pathway.min_voice_duration_seconds / 60)}+ min required
                  </Badge>
                </CardTitle>
                <CardDescription>
                  Upload a voice recording sharing your verbal reflections and insights.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="audio">Audio File</Label>
                  <div className="flex items-center gap-4">
                    <input
                      id="audio"
                      type="file"
                      accept="audio/mp3,audio/m4a,audio/webm,audio/wav"
                      onChange={handleAudioUpload}
                      className="hidden"
                      disabled={isSubmitting}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => document.getElementById("audio")?.click()}
                      disabled={isSubmitting}
                    >
                      <Upload className="w-4 h-4 mr-2" />
                      Choose Audio File
                    </Button>
                    {audioFile && (
                      <div className="flex items-center gap-2 text-sm text-muted-foreground">
                        <Clock className="w-4 h-4" />
                        <span>
                          {Math.floor((audioDuration || 0) / 60)}m {(audioDuration || 0) % 60}s
                        </span>
                        <span>({audioFile.name})</span>
                      </div>
                    )}
                  </div>
                </div>

                <p className="text-xs text-muted-foreground">
                  Supported formats: MP3, M4A, WebM, WAV. Minimum duration:{" "}
                  {Math.floor(data.pathway.min_voice_duration_seconds / 60)} minutes.
                </p>
              </CardContent>
            </Card>
          )}

          {/* Error/Success Messages */}
          {error && (
            <Alert variant="destructive">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {success && (
            <Alert className="border-green-200 bg-green-50 text-green-800">
              <AlertDescription>{success}</AlertDescription>
            </Alert>
          )}

          {/* Submit Button */}
          <div className="flex justify-center">
            <Button type="submit" size="lg" disabled={!isValid || isSubmitting} className="px-12">
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Submit Report
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
