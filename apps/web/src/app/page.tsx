import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@my-better-t-app/ui/components/card";
import { GraduationCap, BookOpen } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
      <div className="text-center mb-10">
        <h1 className="text-3xl font-bold tracking-tight mb-2">School Dashboard</h1>
        <p className="text-muted-foreground">Choose your role to continue</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-lg">
        <Link href="/student" className="group">
          <Card className="h-full transition-colors hover:bg-accent/50 cursor-pointer min-h-[180px]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <GraduationCap className="size-5 text-rose-400" />
                Student
              </CardTitle>
              <CardDescription>Browse & submit files</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                View folders, download files, and upload submissions.
              </p>
            </CardContent>
          </Card>
        </Link>

        <Link href="/teacher" className="group">
          <Card className="h-full transition-colors hover:bg-accent/50 cursor-pointer min-h-[180px]">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
<<<<<<< HEAD
                <BookOpen className="size-5 text-cyan-400" />
=======
                <BookOpen className="size-5 text-blue-600" />
>>>>>>> a07a87f (feat: update icon colors for student and teacher cards)
                Teacher
              </CardTitle>
              <CardDescription>Manage files & folders</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-muted-foreground">
                Full dashboard with CRUD operations and submission tracking.
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
