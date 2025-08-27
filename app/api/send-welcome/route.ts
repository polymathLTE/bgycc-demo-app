import { type NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json()

    if (!userId) {
      return NextResponse.json({ error: "User ID is required" }, { status: 400 })
    }

    const supabase = createClient()

    // Get user profile
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("email, full_name, pathway")
      .eq("id", userId)
      .single()

    if (profileError || !profile) {
      return NextResponse.json({ error: "User not found" }, { status: 404 })
    }

    // Welcome email is automatically sent by Supabase when user confirms their email

    return NextResponse.json({
      message: "User profile retrieved successfully",
      email: profile.email,
    })
  } catch (error) {
    console.error("Send welcome error:", error)
    return NextResponse.json(
      {
        error: "Failed to process welcome request",
      },
      { status: 500 },
    )
  }
}
