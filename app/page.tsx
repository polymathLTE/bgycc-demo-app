"use client"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Users, Target, ArrowRight, CheckCircle, Clock, MessageSquare } from "lucide-react"
import Link from "next/link"

export default function HomePage() {
  return (
    <div className="flex min-h-svh w-full flex-col">
      {/* Hero Section */}
      <section className="flex flex-col items-center justify-center px-6 py-24 text-center bg-gradient-to-b from-primary/5 to-background">
        <div className="max-w-4xl space-y-8">
          <div className="space-y-4">
            <Badge variant="secondary" className="text-sm">
              School of Leadership
            </Badge>
            <h1 className="text-4xl font-bold tracking-tight sm:text-6xl">Becoming The Greatest You</h1>
            <h2 className="text-2xl font-semibold text-primary sm:text-3xl">Christian Community</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              A place where lives are transformed through structured leadership development, daily accountability, and
              Christian community support.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Button asChild size="lg" className="text-lg px-8">
              <Link href="/auth/sign-up">
                Join BGYCC
                <ArrowRight className="w-5 h-5 ml-2" />
              </Link>
            </Button>
            <Button asChild variant="outline" size="lg" className="text-lg px-8 bg-transparent">
              <Link href="/auth/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="px-6 py-24">
        <div className="max-w-6xl mx-auto">
          <div className="text-center space-y-4 mb-16">
            <h2 className="text-3xl font-bold">Your Leadership Journey</h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Experience structured growth through our proven 30-day cycles with personal mentorship and community
              support.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <Users className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Personal Mentorship</CardTitle>
                <CardDescription>
                  Get assigned a dedicated leader who will guide your journey and provide personalized feedback.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    One-on-one guidance
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Regular feedback on reports
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Pathway-specific expertise
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <Clock className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>30-Day Cycles</CardTitle>
                <CardDescription>
                  Structured daily reporting with written reflections and voice notes to track your growth.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Daily written reports (350+ chars)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Voice notes (4+ minutes)
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Progress tracking
                  </li>
                </ul>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="w-12 h-12 bg-primary/10 rounded-lg flex items-center justify-center mb-4">
                  <MessageSquare className="w-6 h-6 text-primary" />
                </div>
                <CardTitle>Accountability Partners</CardTitle>
                <CardDescription>
                  Connect with fellow members for mutual support and encouragement throughout your journey.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm text-muted-foreground">
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Peer feedback system
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Community support
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle className="w-4 h-4 text-green-500" />
                    Shared growth journey
                  </li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Pathways Section */}
      <section className="px-6 py-24 bg-muted/30">
        <div className="max-w-4xl mx-auto text-center">
          <div className="space-y-4 mb-12">
            <h2 className="text-3xl font-bold">Choose Your Pathway</h2>
            <p className="text-xl text-muted-foreground">
              Select the leadership development track that aligns with your goals and calling.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            <Card className="text-left">
              <CardHeader>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/20 rounded-lg flex items-center justify-center">
                    <Target className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                  </div>
                  <div>
                    <CardTitle>Leadership Development</CardTitle>
                    <Badge variant="secondary">Most Popular</Badge>
                  </div>
                </div>
                <CardDescription>
                  Develop core leadership skills through biblical principles and practical application.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li>• Character-based leadership</li>
                  <li>• Team building and communication</li>
                  <li>• Vision casting and execution</li>
                  <li>• Servant leadership principles</li>
                </ul>
              </CardContent>
            </Card>

            <Card className="text-left">
              <CardHeader>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 bg-green-100 dark:bg-green-900/20 rounded-lg flex items-center justify-center">
                    <MessageSquare className="w-5 h-5 text-green-600 dark:text-green-400" />
                  </div>
                  <CardTitle>Public Speaking Mastery</CardTitle>
                </div>
                <CardDescription>
                  Master the art of public speaking and communication for ministry and leadership.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li>• Confident public speaking</li>
                  <li>• Message preparation and delivery</li>
                  <li>• Audience engagement techniques</li>
                  <li>• Overcoming speaking anxiety</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="px-6 py-24">
        <div className="max-w-2xl mx-auto text-center space-y-8">
          <div className="space-y-4">
            <h2 className="text-3xl font-bold">Ready to Transform Your Life?</h2>
            <p className="text-xl text-muted-foreground">
              Join thousands of believers who are becoming the greatest version of themselves through BGYCC.
            </p>
          </div>

          <Button asChild size="lg" className="text-lg px-12">
            <Link href="/auth/sign-up">
              Start Your Journey Today
              <ArrowRight className="w-5 h-5 ml-2" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  )
}
