"use client"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Separator } from "@/components/ui/separator"
import { Calendar, MessageSquare, Mic, ArrowLeft, User } from "lucide-react"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useState, useEffect } from "react"

interface ReportData {
  id: string
  cycle_number: number
  day_number: number
  content: string
  char_count: number
  audio_url: string | null
  audio_duration_seconds: number | null
  created_at: string
  user: {
    full_name: string
  }
  feedbacks: Array<{
    id: string
    content: string
    created_at: string
    author: {
      full_name: string
      is_leader: boolean
    }
  }>
}

export default function ReportViewPage() {
  const params = useParams()
  const router = useRouter()
  const [report, setReport] = useState<ReportData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const fetchReport = async () => {
      const supabase = createClient()

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) {
          router.push("/auth/login")
          return
        }

        const { data: reportData, error: reportError } = await supabase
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
            user:profiles!user_id(full_name),
            feedbacks(
              id,
              content,
              created_at,
              author:profiles!author_id(full_name, is_leader)
            )
          `)
          .eq("id", params.id)
          .single()

        if (reportError) throw reportError

        setReport(reportData)
      } catch (error) {
        console.error("Error fetching report:", error)
        setError(error instanceof Error ? error.message : "Failed to load report")
      } finally {
        setIsLoading(false)
      }
    }

    if (params.id) {
      fetchReport()
    }
  }, [params.id, router])

  if (isLoading) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading report...</p>
        </div>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{error || "Report not found"}</p>
            <Button asChild className="mt-4">
              <Link href="/dashboard">Back to Dashboard</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-svh w-full p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center gap-4">
          <Button asChild variant="outline" size="sm">
            <Link href="/dashboard">
              <ArrowLeft className="w-4 h-4 mr-2" />
              Back to Dashboard
            </Link>
          </Button>
          <div className="flex items-center gap-2">
            <Badge variant="outline">Cycle {report.cycle_number}</Badge>
            <Badge variant="secondary">Day {report.day_number}</Badge>
          </div>
        </div>

        {/* Report Details */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Daily Report
                </CardTitle>
                <CardDescription>
                  Submitted by {report.user.full_name} on {new Date(report.created_at).toLocaleDateString()}
                </CardDescription>
              </div>
              <div className="text-right text-sm text-muted-foreground">
                <div className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {new Date(report.created_at).toLocaleString()}
                </div>
                <div className="flex items-center gap-1 mt-1">
                  <MessageSquare className="w-4 h-4" />
                  {report.char_count} characters
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="prose prose-sm max-w-none">
              <div className="whitespace-pre-wrap text-foreground leading-relaxed">{report.content}</div>
            </div>
          </CardContent>
        </Card>

        {/* Audio Note */}
        {report.audio_url && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Mic className="w-5 h-5" />
                Voice Note
                <Badge variant="outline" className="text-xs">
                  {Math.floor((report.audio_duration_seconds || 0) / 60)}m {(report.audio_duration_seconds || 0) % 60}s
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              <audio controls className="w-full">
                <source src={report.audio_url} type="audio/mpeg" />
                Your browser does not support the audio element.
              </audio>
            </CardContent>
          </Card>
        )}

        {/* Feedback Section */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <User className="w-5 h-5" />
              Feedback & Comments
            </CardTitle>
            <CardDescription>Feedback from your leader and accountability partners</CardDescription>
          </CardHeader>
          <CardContent>
            {report.feedbacks.length > 0 ? (
              <div className="space-y-6">
                {report.feedbacks.map((feedback, index) => (
                  <div key={feedback.id}>
                    <div className="flex items-start gap-4">
                      <div className="w-10 h-10 bg-primary/10 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-primary" />
                      </div>
                      <div className="flex-1 space-y-2">
                        <div className="flex items-center gap-2">
                          <span className="font-medium">{feedback.author.full_name}</span>
                          {feedback.author.is_leader && (
                            <Badge variant="secondary" className="text-xs">
                              Leader
                            </Badge>
                          )}
                          <span className="text-sm text-muted-foreground">
                            {new Date(feedback.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="text-sm leading-relaxed whitespace-pre-wrap">{feedback.content}</div>
                      </div>
                    </div>
                    {index < report.feedbacks.length - 1 && <Separator className="mt-6" />}
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No feedback yet. Your leader and accountability partners will provide feedback soon.</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
