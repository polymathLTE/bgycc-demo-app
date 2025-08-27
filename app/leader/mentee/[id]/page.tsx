"use client"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import { ArrowLeft, Calendar, MessageSquare, Mic, User, TrendingUp } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useState, useEffect } from "react"

interface MenteeData {
  id: string
  full_name: string
  email: string
  pathway: string
  status: string
  created_at: string
  progress: {
    cycle_number: number
    day_number: number
    last_report_at: string | null
    status: string
  }
  reports: Array<{
    id: string
    cycle_number: number
    day_number: number
    content: string
    char_count: number
    audio_url: string | null
    audio_duration_seconds: number | null
    created_at: string
    feedbacks: Array<{
      id: string
      content: string
      created_at: string
      author: {
        full_name: string
        is_leader: boolean
      }
    }>
  }>
}

export default function MenteePRPPage() {
  const params = useParams()
  const router = useRouter()
  const [mentee, setMentee] = useState<MenteeData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchMenteeData = async () => {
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
          .select(`
            id,
            full_name,
            email,
            pathway,
            status,
            created_at,
            user_progress!inner(
              cycle_number,
              day_number,
              last_report_at,
              status
            )
          `)
          .eq("id", params.id)
          .eq("assigned_leader", user.id)
          .single()

        if (menteeError) throw menteeError

        // Fetch mentee's reports with feedback
        const { data: reports, error: reportsError } = await supabase
          .from("reports")
          .select(`
            id,
            cycle_number,
            day_number,
            content,
            char_count,
            audio_url,
            audio_duration_seconds,
            created_at,
            feedbacks(
              id,
              content,
              created_at,
              author:profiles!author_id(full_name, is_leader)
            )
          `)
          .eq("user_id", params.id)
          .order("created_at", { ascending: false })
          .limit(20)

        if (reportsError) throw reportsError

        setMentee({
          ...menteeData,
          progress: menteeData.user_progress[0],
          reports: reports || [],
        })
      } catch (error) {
        console.error("Error fetching mentee data:", error)
        setError(error instanceof Error ? error.message : "Failed to load mentee data")
      } finally {
        setIsLoading(false)
      }
    }

    if (params.id) {
      fetchMenteeData()
    }
  }, [params.id, router])

  if (isLoading) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading mentee data...</p>
        </div>
      </div>
    )
  }

  if (error || !mentee) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{error || "Mentee not found"}</p>
            <Button asChild className="mt-4">
              <Link href="/leader/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  const progressPercentage = (mentee.progress.day_number / 30) * 100
  const daysSinceLastReport = mentee.progress.last_report_at
    ? Math.floor((Date.now() - new Date(mentee.progress.last_report_at).getTime()) / (1000 * 60 * 60 * 24))
    : null

  return (
    <div className="min-h-svh w-full p-6">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button asChild variant="outline" size="sm">
            <Link href="/leader/dashboard">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Badge variant="outline">Personal Reporting Page</Badge>
          </div>
        </div>

        {/* Mentee Profile */}
        <Card>
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex items-start gap-4">
                <Avatar className="w-16 h-16">
                  <AvatarFallback className="bg-primary/10 text-primary font-semibold text-lg">
                    {mentee.full_name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </AvatarFallback>
                </Avatar>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <CardTitle className="text-2xl">{mentee.full_name}</CardTitle>
                    <Badge variant={mentee.status === "active" ? "default" : "secondary"}>{mentee.status}</Badge>
                  </div>
                  <CardDescription className="text-base">{mentee.email}</CardDescription>
                  <div className="flex items-center gap-4 text-sm text-muted-foreground">
                    <Badge variant="outline">
                      {mentee.pathway === "leadership" ? "Leadership Development" : "Public Speaking Mastery"}
                    </Badge>
                    <span>Joined {new Date(mentee.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              </div>
              <Button asChild>
                <Link href={`/leader/mentee/${mentee.id}/feedback`}>Give Feedback</Link>
              </Button>
            </div>
          </CardHeader>
        </Card>

        {/* Progress Overview */}
        <div className="grid md:grid-cols-3 gap-6">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                Current Progress
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span>Cycle {mentee.progress.cycle_number}</span>
                  <span>Day {mentee.progress.day_number}/30</span>
                </div>
                <Progress value={progressPercentage} className="h-2" />
                <p className="text-xs text-muted-foreground">{30 - mentee.progress.day_number} days remaining</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Last Activity
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="font-medium">
                  {daysSinceLastReport === null
                    ? "Never reported"
                    : daysSinceLastReport === 0
                      ? "Today"
                      : daysSinceLastReport === 1
                        ? "1 day ago"
                        : `${daysSinceLastReport} days ago`}
                </p>
                <p className="text-sm text-muted-foreground">
                  {mentee.progress.last_report_at
                    ? new Date(mentee.progress.last_report_at).toLocaleDateString()
                    : "No reports yet"}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <MessageSquare className="w-5 h-5" />
                Total Reports
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="text-3xl font-bold">{mentee.reports.length}</p>
                <p className="text-sm text-muted-foreground">Reports submitted</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Reports History */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Reports History
            </CardTitle>
            <CardDescription>All reports submitted by {mentee.full_name}</CardDescription>
          </CardHeader>
          <CardContent>
            {mentee.reports.length > 0 ? (
              <div className="space-y-6">
                {mentee.reports.map((report, index) => (
                  <div key={report.id}>
                    <div className="space-y-4">
                      {/* Report Header */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-xs">
                            Cycle {report.cycle_number}
                          </Badge>
                          <Badge variant="secondary" className="text-xs">
                            Day {report.day_number}
                          </Badge>
                          <span className="text-sm text-muted-foreground">
                            {new Date(report.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                          <span>{report.char_count} characters</span>
                          {report.audio_duration_seconds && (
                            <span className="flex items-center gap-1">
                              <Mic className="w-3 h-3" />
                              {Math.floor(report.audio_duration_seconds / 60)}m
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Report Content */}
                      <div className="bg-muted/30 p-4 rounded-lg">
                        <div className="prose prose-sm max-w-none">
                          <div className="whitespace-pre-wrap text-foreground leading-relaxed">{report.content}</div>
                        </div>
                      </div>

                      {/* Audio Note */}
                      {report.audio_url && (
                        <div className="bg-muted/20 p-4 rounded-lg">
                          <div className="flex items-center gap-2 mb-2">
                            <Mic className="w-4 h-4" />
                            <span className="text-sm font-medium">Voice Note</span>
                            <Badge variant="outline" className="text-xs">
                              {Math.floor((report.audio_duration_seconds || 0) / 60)}m{" "}
                              {(report.audio_duration_seconds || 0) % 60}s
                            </Badge>
                          </div>
                          <audio controls className="w-full">
                            <source src={report.audio_url} type="audio/mpeg" />
                            Your browser does not support the audio element.
                          </audio>
                        </div>
                      )}

                      {/* Feedback */}
                      {report.feedbacks.length > 0 && (
                        <div className="space-y-3">
                          <h4 className="text-sm font-medium flex items-center gap-2">
                            <User className="w-4 h-4" />
                            Feedback
                          </h4>
                          {report.feedbacks.map((feedback) => (
                            <div key={feedback.id} className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg">
                              <div className="flex items-center gap-2 mb-2">
                                <span className="text-sm font-medium">{feedback.author.full_name}</span>
                                {feedback.author.is_leader && (
                                  <Badge variant="secondary" className="text-xs">
                                    Leader
                                  </Badge>
                                )}
                                <span className="text-xs text-muted-foreground">
                                  {new Date(feedback.created_at).toLocaleDateString()}
                                </span>
                              </div>
                              <div className="text-sm leading-relaxed whitespace-pre-wrap">{feedback.content}</div>
                            </div>
                          ))}
                        </div>
                      )}

                      {/* Add Feedback Button */}
                      <div className="flex justify-end">
                        <Button asChild variant="outline" size="sm">
                          <Link href={`/leader/mentee/${mentee.id}/feedback?report=${report.id}`}>
                            {report.feedbacks.some((f) => f.author.is_leader) ? "Add More Feedback" : "Give Feedback"}
                          </Link>
                        </Button>
                      </div>
                    </div>
                    {index < mentee.reports.length - 1 && <Separator className="mt-6" />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 text-muted-foreground">
                <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <h3 className="text-lg font-semibold mb-2">No Reports Yet</h3>
                <p>{mentee.full_name} hasn't submitted any reports yet.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
