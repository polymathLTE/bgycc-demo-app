"use client"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Calendar, BookOpen, Users, MessageSquare, Clock, CheckCircle, AlertCircle } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import Link from "next/link"

interface DashboardData {
  profile: {
    full_name: string
    pathway: string
    email_confirmed_at: string | null
    assigned_leader: {
      full_name: string
    } | null
  }
  progress: {
    cycle_number: number
    day_number: number
    last_report_at: string | null
    status: string
  }
  todayReport: {
    id: string
    created_at: string
  } | null
  recentReports: Array<{
    id: string
    day_number: number
    cycle_number: number
    created_at: string
    char_count: number
    audio_duration_seconds: number | null
  }>
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    const fetchDashboardData = async () => {
      const supabase = createClient()

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) {
          router.push("/auth/login")
          return
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("full_name, pathway, email_confirmed_at, assigned_leader")
          .eq("id", user.id)
          .maybeSingle()

        if (profileError) {
          console.error("[v0] Profile fetch error:", profileError)
          throw new Error("Failed to load profile. Please check database configuration.")
        }

        if (!profile) {
          throw new Error("Profile not found. Please contact support.")
        }

        if (!profile.email_confirmed_at) {
          router.push("/auth/login?message=Please confirm your email first")
          return
        }

        let leaderInfo = null
        if (profile.assigned_leader) {
          try {
            const { data: leader, error: leaderError } = await supabase
              .from("profiles")
              .select("full_name")
              .eq("id", profile.assigned_leader)
              .maybeSingle()

            if (leaderError) {
              console.error("[v0] Leader fetch error:", leaderError)
              leaderInfo = null
            } else {
              leaderInfo = leader
            }
          } catch (error) {
            console.error("[v0] Leader fetch failed:", error)
            leaderInfo = null
          }
        }

        let progress
        const { data: existingProgress, error: progressError } = await supabase
          .from("user_progress")
          .select("*")
          .eq("user_id", user.id)
          .maybeSingle()

        if (progressError) {
          console.error("[v0] Progress fetch error:", progressError)
          throw new Error("Failed to load progress data.")
        }

        if (!existingProgress) {
          // Create initial progress record
          const { data: newProgress, error: createError } = await supabase
            .from("user_progress")
            .insert({
              user_id: user.id,
              cycle_number: 1,
              day_number: 1,
              status: "in_progress",
            })
            .select()
            .single()

          if (createError) {
            console.error("[v0] Progress creation error:", createError)
            throw new Error("Failed to initialize progress.")
          }
          progress = newProgress
        } else {
          progress = existingProgress
        }

        const today = new Date().toISOString().split("T")[0]
        const { data: todayReport, error: todayError } = await supabase
          .from("reports")
          .select("id, created_at")
          .eq("user_id", user.id)
          .gte("created_at", today)
          .lt("created_at", today + "T23:59:59")
          .maybeSingle()

        if (todayError) {
          console.error("[v0] Today report fetch error:", todayError)
          // Don't throw, just set to null
        }

        // Fetch recent reports
        const { data: recentReports, error: reportsError } = await supabase
          .from("reports")
          .select("id, day_number, cycle_number, created_at, char_count, audio_duration_seconds")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5)

        if (reportsError && reportsError.code !== "PGRST116") throw reportsError

        setData({
          profile: {
            ...profile,
            assigned_leader: leaderInfo,
          },
          progress,
          todayReport,
          recentReports: recentReports || [],
        })
      } catch (error) {
        console.error("[v0] Dashboard error:", error)
        if (error instanceof Error) {
          if (error.message.includes("infinite recursion")) {
            setError("Database configuration issue. Please contact support to fix RLS policies.")
          } else {
            setError(error.message)
          }
        } else {
          setError("Failed to load dashboard")
        }
      } finally {
        setIsLoading(false)
      }
    }

    fetchDashboardData()
  }, [router])

  if (isLoading) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-destructive">Error</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-muted-foreground">{error}</p>
            <Button onClick={() => window.location.reload()} className="mt-4">
              Try Again
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  if (!data) return null

  const { profile, progress, todayReport, recentReports } = data
  const progressPercentage = (progress.day_number / 30) * 100
  const hasSubmittedToday = !!todayReport

  return (
    <div className="min-h-svh w-full p-6 space-y-8">
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">Welcome back, {profile.full_name}!</h1>
            <p className="text-muted-foreground">Continue your leadership journey with BGYCC School of Leadership</p>
          </div>
          <Badge variant="secondary" className="w-fit">
            {profile.pathway === "leadership" ? "Leadership Development" : "Public Speaking Mastery"}
          </Badge>
        </div>

        {/* Progress Overview */}
        <div className="grid md:grid-cols-3 gap-6 mb-8">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Current Progress
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div className="flex justify-between text-sm">
                  <span>Cycle {progress.cycle_number}</span>
                  <span>Day {progress.day_number}/30</span>
                </div>
                <Progress value={progressPercentage} className="h-2" />
                <p className="text-xs text-muted-foreground">{30 - progress.day_number} days remaining in this cycle</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <Users className="w-5 h-5" />
                Your Leader
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="font-medium">{profile.assigned_leader?.full_name || "Being assigned..."}</p>
                <p className="text-sm text-muted-foreground">Your dedicated mentor for guidance and feedback</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg flex items-center gap-2">
                <BookOpen className="w-5 h-5" />
                Current Book
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <p className="font-medium">Miracle Morning</p>
                <p className="text-sm text-muted-foreground">by Hal Elrod</p>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Today's Report Status */}
        <Card className="mb-8">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              {hasSubmittedToday ? (
                <CheckCircle className="w-5 h-5 text-green-500" />
              ) : (
                <AlertCircle className="w-5 h-5 text-orange-500" />
              )}
              Today's Report - Day {progress.day_number}
            </CardTitle>
            <CardDescription>
              {hasSubmittedToday
                ? "Great job! You've submitted your report for today."
                : "Submit your daily report to continue your progress."}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hasSubmittedToday ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="w-4 h-4" />
                  Submitted at {new Date(todayReport.created_at).toLocaleTimeString()}
                </div>
                <Button asChild variant="outline">
                  <Link href={`/reports/${todayReport.id}`}>View Report</Link>
                </Button>
              </div>
            ) : (
              <Button asChild size="lg" className="w-full sm:w-auto">
                <Link href="/report/submit">Submit Today's Report</Link>
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Recent Reports */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="w-5 h-5" />
              Recent Reports
            </CardTitle>
            <CardDescription>Your latest submissions and progress</CardDescription>
          </CardHeader>
          <CardContent>
            {recentReports.length > 0 ? (
              <div className="space-y-4">
                {recentReports.map((report) => (
                  <div
                    key={report.id}
                    className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-xs">
                          Cycle {report.cycle_number}
                        </Badge>
                        <span className="text-sm font-medium">Day {report.day_number}</span>
                      </div>
                      <div className="flex items-center gap-4 text-xs text-muted-foreground">
                        <span>{report.char_count} characters</span>
                        {report.audio_duration_seconds && (
                          <span>{Math.floor(report.audio_duration_seconds / 60)}m audio</span>
                        )}
                        <span>{new Date(report.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/reports/${report.id}`}>View</Link>
                    </Button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-50" />
                <p>No reports yet. Submit your first report to get started!</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
