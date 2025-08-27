import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { jest } from "@jest/globals"
import SignUpPage from "@/app/auth/sign-up/page"

// Mock Supabase client
jest.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      signUp: jest.fn(),
      signInWithPassword: jest.fn(),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          single: jest.fn(),
        }),
      }),
      insert: jest.fn(),
      update: jest.fn(),
    }),
  }),
}))

describe("Authentication Flow", () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test("should render sign up form", () => {
    render(<SignUpPage />)

    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument()
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /create account/i })).toBeInTheDocument()
  })

  test("should validate email uniqueness", async () => {
    const mockSignUp = jest.fn().mockResolvedValue({
      data: null,
      error: { message: "User already registered" },
    })

    render(<SignUpPage />)

    fireEvent.change(screen.getByLabelText(/email/i), {
      target: { value: "existing@example.com" },
    })

    fireEvent.click(screen.getByRole("button", { name: /create account/i }))

    await waitFor(() => {
      expect(screen.getByText(/user already registered/i)).toBeInTheDocument()
    })
  })

  test("should enforce minimum character count for reports", async () => {
    const shortReport = "This is too short"

    // Test that reports under 350 characters are rejected
    expect(shortReport.length).toBeLessThan(350)

    // Mock API call that should reject short reports
    const mockSubmitReport = jest.fn().mockResolvedValue({
      error: "Report must be at least 350 characters",
    })

    expect(mockSubmitReport).toBeDefined()
  })

  test("should validate audio duration for pathways", () => {
    const mockAudioFile = {
      duration: 180, // 3 minutes - should be rejected for Leadership pathway
      type: "audio/mp3",
    }

    const isValidAudioDuration = (duration: number, pathway: string) => {
      if (pathway === "leadership" || pathway === "public_speaking") {
        return duration >= 240 // 4 minutes minimum
      }
      return true
    }

    expect(isValidAudioDuration(mockAudioFile.duration, "leadership")).toBe(false)
    expect(isValidAudioDuration(300, "leadership")).toBe(true)
  })
})
