import Link from "next/link";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@my-better-t-app/ui/components/card";
import { GraduationCap, BookOpen } from "lucide-react";

export default function Home() {
  return (
    <div className="flex flex-col items-center justify-center min-h-[80vh] px-4">
      <div className="text-center mb-10 animate-slide-up">
        <h1 className="text-4xl font-bold tracking-tight mb-2">School Dashboard</h1>
        <p className="text-muted-foreground text-sm">Choose your role to continue</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 w-full max-w-lg">
        <Link href="/student" className="group animate-slide-up" style={{ animationDelay: "0.1s" }}>
          <Card className="h-full transition-smooth hover:scale-[1.02] hover:shadow-lg hover:shadow-primary/5 cursor-pointer min-h-[200px] hover:outline-2 hover:outline-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <div className="flex size-8 items-center justify-center rounded-lg bg-neon-cyan/10">
                  <GraduationCap className="size-5 text-neon-cyan" />
                </div>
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

        <Link href="/teacher" className="group animate-slide-up" style={{ animationDelay: "0.2s" }}>
          <Card className="h-full transition-smooth hover:scale-[1.02] hover:shadow-lg hover:shadow-primary/5 cursor-pointer min-h-[200px] hover:outline-2 hover:outline-primary/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <div className="flex size-8 items-center justify-center rounded-lg bg-primary/10">
                  <BookOpen className="size-5 text-primary" />
                </div>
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
