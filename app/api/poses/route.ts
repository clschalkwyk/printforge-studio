import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import {
  optionalStringField,
  requireJsonObject,
  requiredStringField,
} from "@/lib/request-fields";

export async function GET() {
  const poses = await prisma.pose.findMany({ orderBy: { createdAt: "desc" } });
  return NextResponse.json(poses);
}

export async function POST(request: Request) {
  try {
    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { error: "Request body must be valid JSON" },
        { status: 400 }
      );
    }
    const body = requireJsonObject(rawBody);
    if (!body.ok) {
      return NextResponse.json({ error: body.error }, { status: 400 });
    }
    const name = requiredStringField(body.value, "name");
    const description = requiredStringField(body.value, "description");
    const promptFragment = requiredStringField(body.value, "promptFragment");
    const aspectHint = optionalStringField(
      body.value,
      "aspectHint",
      "portrait"
    );
    if (!name.ok) return NextResponse.json({ error: name.error }, { status: 400 });
    if (!description.ok)
      return NextResponse.json({ error: description.error }, { status: 400 });
    if (!promptFragment.ok)
      return NextResponse.json(
        { error: promptFragment.error },
        { status: 400 }
      );
    if (!aspectHint.ok)
      return NextResponse.json({ error: aspectHint.error }, { status: 400 });

    const pose = await prisma.pose.create({
      data: {
        name: name.value,
        description: description.value,
        aspectHint: aspectHint.value,
        promptFragment: promptFragment.value,
      },
    });

    return NextResponse.json(pose, { status: 201 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: "Failed to create pose" },
      { status: 500 }
    );
  }
}
