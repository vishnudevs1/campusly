import { NextResponse } from "next/server";
import { adminEmailAddresses } from "@/brand";
import { emailOtpConfigured } from "@/lib/otp";

export async function GET() {
  return NextResponse.json({ emailOtp: emailOtpConfigured(), adminEmails: adminEmailAddresses() });
}
