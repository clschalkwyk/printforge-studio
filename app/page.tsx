import Link from "next/link";
import { prisma } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { parseGenerationParameterSnapshot } from "@/lib/generation-parameters";
import {
  Shirt,
  User,
  PersonStanding,
  Wand2,
  DollarSign,
  ArrowRight,
} from "lucide-react";

export default async function DashboardPage() {
  const [designs, models, poses, generations] = await Promise.all([
    prisma.design.count(),
    prisma.model.count(),
    prisma.pose.count(),
    prisma.generation.findMany({
      take: 5,
      orderBy: { createdAt: "desc" },
      include: { design: true, model: true, pose: true },
    }),
  ]);

  const totalCost = await prisma.generation
    .aggregate({ _sum: { costUsd: true } })
    .then((r) => r._sum.costUsd ?? 0);

  const statCards = [
    { label: "Designs", value: designs, icon: Shirt, href: "/designs" },
    { label: "Models", value: models, icon: User, href: "/models" },
    { label: "Poses", value: poses, icon: PersonStanding, href: "/poses" },
    {
      label: "Est. Spend",
      value: `$${totalCost.toFixed(2)}`,
      icon: DollarSign,
      href: "/gallery",
    },
  ];

  return (
    <div className="space-y-8">
      <section className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight">AI T-Shirt Asset Generator</h1>
        <p className="text-muted-foreground max-w-2xl">
          Upload your gothic designs, manage models and poses, then generate
          mockups, model photos, and short videos for your store and social
          channels.
        </p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link key={stat.label} href={stat.href}>
              <Card className="hover:bg-muted/50 transition-colors">
                <CardHeader className="flex flex-row items-center justify-between pb-2">
                  <CardTitle className="text-sm font-medium">{stat.label}</CardTitle>
                  <Icon className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{stat.value}</div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </section>

      <section className="flex flex-wrap gap-3">
        <Link
          href="/generate"
          className={cn(buttonVariants({ variant: "default" }), "gap-2")}
        >
          <Wand2 className="h-4 w-4" />
          Start Generating
        </Link>
        <Link
          href="/designs"
          className={cn(buttonVariants({ variant: "outline" }), "gap-2")}
        >
          Manage Designs
          <ArrowRight className="h-4 w-4" />
        </Link>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Recent Generations</h2>
        {generations.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-muted-foreground">
              No generations yet. Head to{" "}
              <Link href="/generate" className="underline">Generate</Link>{" "}
              to create your first assets.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {generations.map((gen) => {
              const snapshot = parseGenerationParameterSnapshot(
                gen.parameterSnapshot
              );

              return (
                <Card key={gen.id}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">
                      {snapshot?.designName ?? gen.design.name}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="text-sm text-muted-foreground">
                    <div>Model: {snapshot?.modelName ?? gen.model.name}</div>
                    <div>Pose: {snapshot?.poseName ?? gen.pose.name}</div>
                    <div className="capitalize mt-1">
                      Status:{" "}
                      <span
                        className={
                          gen.status === "done"
                            ? "text-green-600"
                            : gen.status === "failed"
                            ? "text-red-600"
                            : "text-amber-600"
                        }
                      >
                        {gen.status}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
