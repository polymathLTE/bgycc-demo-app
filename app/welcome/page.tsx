"use client"

import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { BookOpen, Users, Target, ArrowRight } from "lucide-react"
import { useRouter } from "next/navigation"
import { useState, useEffect } from "react"

interface UserProfile {
  full_name: string
  pathway: string
  assigned_leader: {
    full_name: string
  } | null
}

export default function WelcomePage() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()

  useEffect(() => {
    const fetchProfile = async () => {
      const supabase = createClient()

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser()

        if (!user) {
          router.push("/auth/login")
          return
        }

        if (!user.email_confirmed_at) {
          router.push("/auth/sign-up")
          return
        }

        const { data: profileData, error } = await supabase
          .from("profiles")
          .select(`
            full_name,
            pathway,
            assigned_leader:profiles!assigned_leader(full_name)
          `)
          .eq("id", user.id)
          .single()

        if (error) throw error

        setProfile(profileData)
      } catch (error) {
        console.error("Error fetching profile:", error)
      } finally {
        setIsLoading(false)
      }
    }

    fetchProfile()
  }, [router])

  const handleContinue = () => {
    router.push("/dashboard")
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

  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-2xl">
        <div className="flex flex-col gap-8">
          <Card className="text-center">
            <CardHeader>
              <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                <Target className="w-8 h-8 text-primary" />
              </div>
              <CardTitle className="text-3xl">Welcome to BGYCC!</CardTitle>
              <CardDescription className="text-lg">
                Congratulations and Welcome to BGYCC School of Leadership — a place where lives are transformed.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="text-left space-y-4">
                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-primary" />
                    <span className="font-medium">Your Leader</span>
                  </div>
                  <span className="text-muted-foreground">
                    {profile?.assigned_leader?.full_name || "Being assigned..."}
                  </span>
                </div>

                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <Target className="w-5 h-5 text-primary" />
                    <span className="font-medium">Your Pathway</span>
                  </div>
                  <Badge variant="secondary">
                    {profile?.pathway === "leadership" ? "Leadership Development" : "Public Speaking Mastery"}
                  </Badge>
                </div>

                <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <BookOpen className="w-5 h-5 text-primary" />
                    <span className="font-medium">First Book</span>
                  </div>
                  <span className="text-muted-foreground">Miracle Morning by Hal Elrod</span>
                </div>
              </div>

              <div className="bg-blue-50 dark:bg-blue-950/20 p-6 rounded-lg text-left">
                <h3 className="font-semibold text-blue-900 dark:text-blue-100 mb-2">Your 30-Day Journey Begins Now</h3>
                <p className="text-blue-800 dark:text-blue-200 text-sm">
                  You'll submit daily written reports (minimum 350 characters) and voice notes (4+ minutes) for 30 days.
                  Your assigned leader and accountability partners will provide feedback and support throughout your
                  journey.
                </p>
              </div>

              <Button onClick={handleContinue} className="w-full" size="lg">
                Start Your Journey
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
