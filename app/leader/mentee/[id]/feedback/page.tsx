"use client"

import type React from "react"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { ArrowLeft, Send, MessageSquare } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter, useSearchParams } from "next/navigation"
import { useState, useEffect } from "react"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface FeedbackData {
  mentee: {
    id: string
    full_name: string
    pathway: string
  }
  reports: Array<{
    id: string
    cycle_number: number
    day_number: number
    content: string
    created_at: string
    char_count: number
    audio_duration_seconds: number | null
  }>
  selectedReport?: {
    id: string
    cycle_number: number
    day_number: number
    content: string
    created_at: string
  }
}

export default function GiveFeedbackPage() {
  const params = useParams()
  const searchParams = useSearchParams()
  const router = useRouter()
  const [data, setData] = useState<FeedbackData | null>(null)
  const [selectedReportId, setSelectedReportId] = useState<string>("")
  const [feedback, setFeedback] = useState("")
  const [charCount, setCharCount] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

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

        // Verify leader access
        const { data: leaderProfile } = await supabase.from("profiles").select("is_leader").eq("id", user.id).single()

        if (!leaderProfile?.is_leader) {
          router.push("/dashboard")
          return
        }

        // Fetch mentee data
        const { data: menteeData, error: menteeError } = await supabase
          .from("profiles")
          .select("id, full_name, pathway")
          .eq("id", params.id)
          .eq("assigned_leader", user.id)
          .single()

        if (menteeError) throw menteeError

        // Fetch recent reports
        const { data: reports, error: reportsError } = await supabase
          .from("reports")
          .select("id, cycle_number, day_number, content, created_at, char_count, audio_duration_seconds")
          .eq("user_id", params.id)
          .order("created_at", { ascending: false })
          .limit(10)

        if (reportsError) throw reportsError

        // Set selected report from URL params
        const reportParam = searchParams.get("report")
        const selectedReport = reportParam ? reports?.find((r) => r.id === reportParam) : reports?.[0]

        setData({
          mentee: menteeData,
          reports: reports || [],
          selectedReport,
        })

        if (selectedReport) {
          setSelectedReportId(selectedReport.id)
        }
      } catch (error) {
        console.error("Error fetching data:", error)
        setError(error instanceof Error ? error.message : "Failed to load data")
      } finally {
        setIsLoading(false)
      }
    }

    if (params.id) {
      fetchData()
    }
  }, [params.id, router, searchParams])

  const handleFeedbackChange = (value: string) => {
    setFeedback(value)
    setCharCount(value.length)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!selectedReportId || !feedback.trim()) return

    setIsSubmitting(true)
    setError(null)

    try {
      const supabase = createClient()

      const { error: submitError } = await supabase.from("feedbacks").insert({
        report_id: selectedReportId,
        author_id: (await supabase.auth.getUser()).data.user?.id,
        content: feedback.trim(),
        char_count: charCount,
      })

      if (submitError) throw submitError

      setSuccess("Feedback submitted successfully!")
      setFeedback("")
      setCharCount(0)

      // Redirect after success
      setTimeout(() => {
        router.push(`/leader/mentee/${params.id}`)
      }, 2000)
    } catch (error) {
      console.error("Error submitting feedback:", error)
      setError(error instanceof Error ? error.message : "Failed to submit feedback")
    } finally {
      setIsSubmitting(false)
    }
  }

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

  if (!data) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">Failed to load mentee data</p>
            <Button asChild className="mt-4">
              <Link href="/leader/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const selectedReport = data.reports.find((r) => r.id === selectedReportId)

  return (
    <div className="min-h-svh w-full p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button asChild variant="outline" size="sm">
            <Link href={`/leader/mentee/${params.id}`}>
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to PRP
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Badge variant="outline">Give Feedback</Badge>
          </div>
        </div>

        {/* Mentee Info */}
        <Card>
          <CardHeader>
            <CardTitle>Give Feedback to {data.mentee.full_name}</CardTitle>
            <CardDescription>Provide encouraging and constructive feedback on their leadership journey</CardDescription>
          </CardHeader>
        </Card>

        {/* Report Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Select Report</CardTitle>
            <CardDescription>Choose which report you'd like to give feedback on</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="report-select">Report</Label>
              <Select value={selectedReportId} onValueChange={setSelectedReportId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select a report to give feedback on" />
                </SelectTrigger>
                <SelectContent>
                  {data.reports.map((report) => (
                    <SelectItem key={report.id} value={report.id}>
                      Cycle {report.cycle_number}, Day {report.day_number} -{" "}
                      {new Date(report.created_at).toLocaleDateString()}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Selected Report Preview */}
            {selectedReport && (
              <div className="bg-muted/30 p-4 rounded-lg space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className="text-xs">
                    Cycle {selectedReport.cycle_number}
                  </Badge>
                  <Badge variant="secondary" className="text-xs">
                    Day {selectedReport.day_number}
                  </Badge>
                  <span className="text-sm text-muted-foreground">
                    {new Date(selectedReport.created_at).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-sm leading-relaxed max-h-32 overflow-y-auto">
                  {selectedReport.content.substring(0, 300)}
                  {selectedReport.content.length > 300 && "..."}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Feedback Form */}
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquare className="w-5 h-5" />
                Your Feedback
                <Badge variant={charCount >= 50 ? "default" : "secondary"} className="text-xs">
                  {charCount} characters
                </Badge>
              </CardTitle>
              <CardDescription>
                Provide thoughtful, encouraging feedback to help {data.mentee.full_name} grow in their leadership
                journey
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="feedback">Your Feedback</Label>
                <Textarea
                  id="feedback"
                  placeholder="Share your thoughts, encouragement, and guidance. What did you appreciate about their reflection? What insights or suggestions do you have for their continued growth?"
                  value={feedback}
                  onChange={(e) => handleFeedbackChange(e.target.value)}
                  className="min-h-[150px] resize-none"
                  disabled={isSubmitting}
                />
              </div>

              <div className="text-sm text-muted-foreground">
                <p>Tips for great feedback:</p>
                <ul className="list-disc list-inside mt-1 space-y-1">
                  <li>Start with something positive and encouraging</li>
                  <li>Be specific about what you noticed in their reflection</li>
                  <li>Offer practical suggestions for growth</li>
                  <li>Connect their insights to biblical principles when appropriate</li>
                  <li>End with encouragement for their continued journey</li>
                </ul>
              </div>
            </CardContent>
          </Card>

          {/* Error/Success Messages */}
          {error && (
            <Alert variant="destructive">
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
            <Button
              type="submit"
              size="lg"
              disabled={!selectedReportId || !feedback.trim() || isSubmitting}
              className="px-12"
            >
              {isSubmitting ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Submitting...
                </>
              ) : (
                <>
                  <Send className="w-4 h-4 mr-2" />
                  Submit Feedback
                </>
              )}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
