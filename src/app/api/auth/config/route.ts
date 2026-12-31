import { NextResponse } from "next/server";
import { emailOtpConfigured } from "@/lib/otp";

export async function GET() {
  return NextResponse.json({ emailOtp: emailOtpConfigured() });
}
