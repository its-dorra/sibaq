import { Activity, Suspense, useState } from "react";
import { createFileRoute, redirect } from "@tanstack/react-router";
import { Sparkles } from "lucide-react";
import { Button } from "#/components/ui/button";
import { QuestionAiChat } from "#/features/questions/components/QuestionAiChat";
import type { QuestionItem } from "#/features/questions/components/QuestionCard";
import { QuestionForm } from "#/features/questions/components/QuestionForm";
import { QuestionList } from "#/features/questions/components/QuestionList";
import { QuestionListSkeleton } from "#/features/questions/components/QuestionListSkeleton";
import { managerQuestionsQueryOptions } from "#/features/questions/query-options";

export const Route = createFileRoute("/_app/manage/questions")({
  beforeLoad: ({ context }) => {
    if (context.user.role !== "manager") {
      throw redirect({ to: "/" });
    }
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(managerQuestionsQueryOptions()),
  component: ManageQuestionsPage,
});

function ManageQuestionsPage() {
  const [showAiChat, setShowAiChat] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<QuestionItem | null>(
    null,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold">إدارة الأسئلة</h1>
          <p className="text-sm text-muted-foreground">
            أنشئ الأسئلة كمسودات، ثم انشرها لإطلاق جولة. ستجد الجولات المنشورة
            في قسم منفصل.
          </p>
        </div>
        <Button
          type="button"
          variant={showAiChat ? "default" : "outline"}
          size="sm"
          onClick={() => setShowAiChat((prev) => !prev)}
        >
          <Sparkles className="h-4 w-4 ms-1.5" />
          {showAiChat ? "إخفاء المساعد الذكي" : "مساعد إنشاء الأسئلة"}
        </Button>
      </div>

      <div
        className={
          showAiChat
            ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-start"
            : "space-y-6"
        }
      >
        <Activity mode={showAiChat ? "visible" : "hidden"}>
          <div className="lg:order-2 lg:sticky lg:top-24">
            <QuestionAiChat />
          </div>
        </Activity>

        <div className="space-y-6 lg:order-1">
          <QuestionForm
            key={editingQuestion?.id ?? "new"}
            initialQuestion={editingQuestion ?? undefined}
            onDone={() => setEditingQuestion(null)}
          />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">
              الأسئلة المحفوظة والمنشورة
            </h2>
            <Suspense fallback={<QuestionListSkeleton />}>
              <QuestionList onEdit={setEditingQuestion} />
            </Suspense>
          </div>
        </div>
      </div>
    </div>
  );
}
