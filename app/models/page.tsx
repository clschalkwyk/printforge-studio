import { prisma } from "@/lib/db";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ModelForm } from "./model-form";

export default async function ModelsPage() {
  const models = await prisma.model.findMany({
    orderBy: { createdAt: "desc" },
  });
  const referenceCount = models.filter((model) => model.referenceImagePath).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Model Library</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Manage reusable model looks for generated product photography.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:w-72">
          <div className="rounded-md border bg-card p-3">
            <p className="text-xs text-muted-foreground">Profiles</p>
            <p className="text-2xl font-semibold">{models.length}</p>
          </div>
          <div className="rounded-md border bg-card p-3">
            <p className="text-xs text-muted-foreground">References</p>
            <p className="text-2xl font-semibold">{referenceCount}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create Model Profile</CardTitle>
          </CardHeader>
          <CardContent>
            <ModelForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Saved Profiles</CardTitle>
          </CardHeader>
          <CardContent>
            {models.length === 0 ? (
              <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                No model profiles yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Model</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Look</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {models.map((model) => (
                    <TableRow key={model.id}>
                      <TableCell className="min-w-40">
                        <div className="flex items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted">
                            {model.referenceImagePath ? (
                              // Existing uploaded files are already public app assets.
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={model.referenceImagePath}
                                alt={model.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <span className="text-sm font-semibold">
                                {model.name.slice(0, 1)}
                              </span>
                            )}
                          </div>
                          <span className="font-medium">{model.name}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={model.referenceImagePath ? "default" : "outline"}>
                          {model.referenceImagePath ? "Reference ready" : "Prompt only"}
                        </Badge>
                      </TableCell>
                      <TableCell className="min-w-72 max-w-md whitespace-normal text-muted-foreground">
                        {model.description}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
