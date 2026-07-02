import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PoseForm } from "./pose-form";

export default async function PosesPage() {
  const poses = await prisma.pose.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Poses</h1>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Add Pose</CardTitle>
        </CardHeader>
        <CardContent>
          <PoseForm />
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2">
        {poses.map((pose) => (
          <Card key={pose.id}>
            <CardHeader className="pb-2">
              <CardTitle className="text-lg">{pose.name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">{pose.description}</p>
              <div className="text-sm">
                <span className="font-medium">Prompt fragment:</span>{" "}
                {pose.promptFragment}
              </div>
              <div className="text-sm text-muted-foreground">
                Aspect hint: {pose.aspectHint}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
