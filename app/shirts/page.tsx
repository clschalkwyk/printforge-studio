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
import { ShirtForm } from "./shirt-form";

export default async function ShirtsPage() {
  const shirts = await prisma.shirt.findMany({
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">T-shirt Library</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            Manage base garments used as the canvas for design mockups.
          </p>
        </div>
        <div className="rounded-md border bg-card p-3 sm:w-36">
          <p className="text-xs text-muted-foreground">Garments</p>
          <p className="text-2xl font-semibold">{shirts.length}</p>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Create T-shirt</CardTitle>
          </CardHeader>
          <CardContent>
            <ShirtForm />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Saved T-shirts</CardTitle>
          </CardHeader>
          <CardContent>
            {shirts.length === 0 ? (
              <div className="rounded-md border border-dashed p-8 text-center text-sm text-muted-foreground">
                No t-shirts yet.
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>T-shirt</TableHead>
                    <TableHead>Color</TableHead>
                    <TableHead>Base image</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {shirts.map((shirt) => (
                    <TableRow key={shirt.id}>
                      <TableCell className="font-medium">{shirt.name}</TableCell>
                      <TableCell>
                        <Badge variant="outline">{shirt.color}</Badge>
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {shirt.imagePath ? "Uploaded" : "Generated template"}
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
