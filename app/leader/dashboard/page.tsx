"use client"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Progress } from "@/components/ui/progress"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Users, MessageSquare, Calendar, TrendingUp, AlertCircle, CheckCircle, Clock } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"
import Link from "next/link"

interface Mentee {
  id: string
  full_name: string
  pathway: string
  status: string
  created_at: string
  progress: {
    cycle_number: number
    day_number: number
    last_report_at: string | null
    status: string
  }
  recent_reports: Array<{
    id: string
    created_at: string
    char_count: number
    audio_duration_seconds: number | null
  }>
}

interface LeaderStats {
  total_mentees: number
  active_mentees: number
  reports_pending_feedback: number
  avg_mentee_progress: number
}

export default function LeaderDashboardPage() {
  const [mentees, setMentees] = useState<Mentee[]>([])
  const [stats, setStats] = useState<LeaderStats | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const router = useRouter()

  useEffect(() => {
    const fetchLeaderData = async () => {
      const supabase = createClient()

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) {
          router.push("/auth/login")
          return
        }

        // Check if user is a leader
        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("is_leader, full_name")
          .eq("id", user.id)
          .single()

        if (profileError) throw profileError

        if (!profile.is_leader) {
          router.push("/dashboard")
          return
        }

        // Fetch mentees with their progress and recent reports
        const { data: menteesData, error: menteesError } = await supabase
          .from("profiles")
          .select(`
            id,
            full_name,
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
          .eq("assigned_leader", user.id)
          .order("created_at", { ascending: false })

        if (menteesError) throw menteesError

        // Fetch recent reports for each mentee
        const menteesWithReports = await Promise.all(
          (menteesData || []).map(async (mentee) => {
            const { data: reports } = await supabase
              .from("reports")
              .select("id, created_at, char_count, audio_duration_seconds")
              .eq("user_id", mentee.id)
              .order("created_at", { ascending: false })
              .limit(3)

            return {
              ...mentee,
              progress: mentee.user_progress[0],
              recent_reports: reports || [],
            }
          }),
        )

        setMentees(menteesWithReports)

        // Calculate stats
        const totalMentees = menteesWithReports.length
        const activeMentees = menteesWithReports.filter((m) => m.status === "active").length

        // Count reports pending feedback
        const { count: pendingFeedback } = await supabase
          .from("reports")
          .select("*", { count: "exact", head: true })
          .in(
            "user_id",
            menteesWithReports.map((m) => m.id),
          )
          .not("id", "in", `(SELECT report_id FROM feedbacks WHERE author_id = '${user.id}')`)

        // Calculate average progress
        const avgProgress =
          menteesWithReports.reduce((sum, mentee) => sum + mentee.progress.day_number, 0) / totalMentees || 0

        setStats({
          total_mentees: totalMentees,
          active_mentees: activeMentees,
          reports_pending_feedback: pendingFeedback || 0,
          avg_mentee_progress: avgProgress,
        })
      } catch (error) {
        console.error("Error fetching leader data:", error)
        setError(error instanceof Error ? error.message : "Failed to load dashboard")
      } finally {
        setIsLoading(false)
      }
    }

    fetchLeaderData()
  }, [router])

  const getDaysInactive = (lastReportAt: string | null) => {
    if (!lastReportAt) return "Never reported"
    const days = Math.floor((Date.now() - new Date(lastReportAt).getTime()) / (1000 * 60 * 60 * 24))
    if (days === 0) return "Today"
    if (days === 1) return "1 day ago"
    return `${days} days ago`
  }

  const getMenteeStatus = (mentee: Mentee) => {
    if (mentee.status !== "active") return { status: "inactive", color: "secondary" }

    const daysSinceReport = mentee.progress.last_report_at
      ? Math.floor((Date.now() - new Date(mentee.progress.last_report_at).getTime()) / (1000 * 60 * 60 * 24))
      : 999

    if (daysSinceReport === 0) return { status: "current", color: "default" }
    if (daysSinceReport === 1) return { status: "due", color: "secondary" }
    if (daysSinceReport > 7) return { status: "at-risk", color: "destructive" }
    return { status: "behind", color: "secondary" }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-svh w-full items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto"></div>
          <p className="mt-2 text-muted-foreground">Loading leader dashboard...</p>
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

  return (
    <div className="min-h-svh w-full p-6 space-y-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
          <div>
            <h1 className="text-3xl font-bold">Leader Dashboard</h1>
            <p className="text-muted-foreground">Manage and support your mentees on their leadership journey</p>
          </div>
          <Badge variant="secondary" className="w-fit">
            <Users className="w-4 h-4 mr-1" />
            {stats?.total_mentees || 0} Mentees
          </Badge>
        </div>

        {/* Stats Overview */}
        {stats && (
          <div className="grid md:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Users className="w-5 h-5" />
                  Total Mentees
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.total_mentees}</div>
                <p className="text-sm text-muted-foreground">
                  {stats.active_mentees} active, {stats.total_mentees - stats.active_mentees} inactive
                </p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <MessageSquare className="w-5 h-5" />
                  Pending Feedback
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">{stats.reports_pending_feedback}</div>
                <p className="text-sm text-muted-foreground">Reports awaiting your feedback</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Avg Progress
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">Day {Math.round(stats.avg_mentee_progress)}</div>
                <p className="text-sm text-muted-foreground">Average mentee progress</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="text-lg flex items-center gap-2">
                  <CheckCircle className="w-5 h-5" />
                  Active Rate
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold">
                  {stats.total_mentees > 0 ? Math.round((stats.active_mentees / stats.total_mentees) * 100) : 0}%
                </div>
                <p className="text-sm text-muted-foreground">Mentees actively reporting</p>
              </CardContent>
            </Card>
          </div>
        )}

        {/* Mentees Management */}
        <Tabs defaultValue="all" className="space-y-6">
          <TabsList>
            <TabsTrigger value="all">All Mentees</TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="at-risk">At Risk</TabsTrigger>
            <TabsTrigger value="pending">Pending Feedback</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-4">
            {mentees.length > 0 ? (
              <div className="grid gap-4">
                {mentees.map((mentee) => {
                  const statusInfo = getMenteeStatus(mentee)
                  const progressPercentage = (mentee.progress.day_number / 30) * 100

                  return (
                    <Card key={mentee.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-4">
                            <Avatar className="w-12 h-12">
                              <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                                {mentee.full_name
                                  .split(" ")
                                  .map((n) => n[0])
                                  .join("")}
                              </AvatarFallback>
                            </Avatar>
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">{mentee.full_name}</h3>
                                <Badge variant={statusInfo.color as any}>{statusInfo.status}</Badge>
                                <Badge variant="outline" className="text-xs">
                                  {mentee.pathway === "leadership" ? "Leadership" : "Public Speaking"}
                                </Badge>
                              </div>
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <div className="flex items-center gap-1">
                                  <Calendar className="w-4 h-4" />
                                  Cycle {mentee.progress.cycle_number}, Day {mentee.progress.day_number}
                                </div>
                                <div className="flex items-center gap-1">
                                  <Clock className="w-4 h-4" />
                                  {getDaysInactive(mentee.progress.last_report_at)}
                                </div>
                                <div className="flex items-center gap-1">
                                  <MessageSquare className="w-4 h-4" />
                                  {mentee.recent_reports.length} recent reports
                                </div>
                              </div>
                              <div className="space-y-1">
                                <div className="flex justify-between text-xs">
                                  <span>Progress</span>
                                  <span>{Math.round(progressPercentage)}%</span>
                                </div>
                                <Progress value={progressPercentage} className="h-1.5 w-48" />
                              </div>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button asChild variant="outline" size="sm">
                              <Link href={`/leader/mentee/${mentee.id}`}>View PRP</Link>
                            </Button>
                            <Button asChild size="sm">
                              <Link href={`/leader/mentee/${mentee.id}/feedback`}>Give Feedback</Link>
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="text-center py-12">
                  <Users className="w-16 h-16 mx-auto mb-4 text-muted-foreground/50" />
                  <h3 className="text-lg font-semibold mb-2">No Mentees Assigned</h3>
                  <p className="text-muted-foreground">You don't have any mentees assigned yet.</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="active">
            <div className="grid gap-4">
              {mentees
                .filter((mentee) => mentee.status === "active")
                .map((mentee) => {
                  const statusInfo = getMenteeStatus(mentee)
                  const progressPercentage = (mentee.progress.day_number / 30) * 100

                  return (
                    <Card key={mentee.id} className="hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-4">
                            <Avatar className="w-12 h-12">
                              <AvatarFallback className="bg-primary/10 text-primary font-semibold">
                                {mentee.full_name
                                  .split(" ")
                                  .map((n) => n[0])
                                  .join("")}
                              </AvatarFallback>
                            </Avatar>
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">{mentee.full_name}</h3>
                                <Badge variant={statusInfo.color as any}>{statusInfo.status}</Badge>
                              </div>
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span>
                                  Cycle {mentee.progress.cycle_number}, Day {mentee.progress.day_number}
                                </span>
                                <span>{getDaysInactive(mentee.progress.last_report_at)}</span>
                              </div>
                              <Progress value={progressPercentage} className="h-1.5 w-48" />
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button asChild variant="outline" size="sm">
                              <Link href={`/leader/mentee/${mentee.id}`}>View PRP</Link>
                            </Button>
                            <Button asChild size="sm">
                              <Link href={`/leader/mentee/${mentee.id}/feedback`}>Give Feedback</Link>
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
            </div>
          </TabsContent>

          <TabsContent value="at-risk">
            <div className="grid gap-4">
              {mentees
                .filter((mentee) => {
                  const daysSinceReport = mentee.progress.last_report_at
                    ? Math.floor(
                        (Date.now() - new Date(mentee.progress.last_report_at).getTime()) / (1000 * 60 * 60 * 24),
                      )
                    : 999
                  return daysSinceReport > 7 || mentee.status !== "active"
                })
                .map((mentee) => {
                  const statusInfo = getMenteeStatus(mentee)
                  const progressPercentage = (mentee.progress.day_number / 30) * 100

                  return (
                    <Card key={mentee.id} className="border-destructive/20 hover:shadow-md transition-shadow">
                      <CardContent className="p-6">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-4">
                            <Avatar className="w-12 h-12">
                              <AvatarFallback className="bg-destructive/10 text-destructive font-semibold">
                                {mentee.full_name
                                  .split(" ")
                                  .map((n) => n[0])
                                  .join("")}
                              </AvatarFallback>
                            </Avatar>
                            <div className="space-y-2">
                              <div className="flex items-center gap-2">
                                <h3 className="font-semibold">{mentee.full_name}</h3>
                                <Badge variant="destructive">
                                  <AlertCircle className="w-3 h-3 mr-1" />
                                  At Risk
                                </Badge>
                              </div>
                              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                                <span>
                                  Cycle {mentee.progress.cycle_number}, Day {mentee.progress.day_number}
                                </span>
                                <span className="text-destructive font-medium">
                                  {getDaysInactive(mentee.progress.last_report_at)}
                                </span>
                              </div>
                              <Progress value={progressPercentage} className="h-1.5 w-48" />
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button asChild variant="outline" size="sm">
                              <Link href={`/leader/mentee/${mentee.id}`}>View PRP</Link>
                            </Button>
                            <Button asChild size="sm">
                              <Link href={`/leader/mentee/${mentee.id}/feedback`}>Reach Out</Link>
                            </Button>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  )
                })}
            </div>
          </TabsContent>

          <TabsContent value="pending">
            <div className="text-center py-12 text-muted-foreground">
              <MessageSquare className="w-16 h-16 mx-auto mb-4 opacity-50" />
              <p>Reports pending feedback functionality will be implemented in the feedback system.</p>
            </div>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}
