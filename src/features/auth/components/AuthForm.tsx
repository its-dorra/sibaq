import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Loader2, ShieldCheck, UserPlus, LogIn } from "lucide-react";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import { ThemeSwitcher } from "#/components/theme-provider";
import { getErrorMessage } from "#/lib/errors";
import {
  bootstrapManagerSchema,
  loginSchema,
  registerSchema,
} from "#/schemas/auth.schema";
import {
  useBootstrapManager,
  useLogin,
  useRegister,
} from "../hooks/use-auth-mutations";

interface AuthFormProps {
  mode: "login" | "register" | "setup";
  hasManager?: boolean;
}

export function AuthForm({ mode, hasManager = true }: AuthFormProps) {
  const [username, setUsername] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");

  const [validationError, setValidationError] = useState<string | null>(null);

  const login = useLogin();
  const register = useRegister();
  const setup = useBootstrapManager();

  const activeMutation =
    mode === "login" ? login : mode === "register" ? register : setup;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (mode === "login") {
      const parsed = loginSchema.safeParse({ username, password });
      if (!parsed.success) {
        setValidationError(
          parsed.error.issues[0]?.message ?? "بيانات الدخول غير صالحة",
        );
        return;
      }
      login.mutate(parsed.data);
      return;
    }

    if (mode === "register") {
      const parsed = registerSchema.safeParse({ username, name, password });
      if (!parsed.success) {
        setValidationError(
          parsed.error.issues[0]?.message ?? "يرجى التحقق من الحقول المدخلة",
        );
        return;
      }
      register.mutate(parsed.data);
    } else {
      const parsed = bootstrapManagerSchema.safeParse({
        username,
        name,
        password,
      });
      if (!parsed.success) {
        setValidationError(
          parsed.error.issues[0]?.message ?? "يرجى التحقق من الحقول المدخلة",
        );
        return;
      }
      setup.mutate(parsed.data);
    }
  };

  const title =
    mode === "login"
      ? "تسجيل الدخول"
      : mode === "register"
        ? "إنشاء حساب لاعب جديد"
        : "إعداد حساب مدير المسابقة";

  const subtitle =
    mode === "login"
      ? "أدخل اسم المستخدم وكلمة المرور للانضمام إلى سباق"
      : mode === "register"
        ? "سجّل حسابك للمشاركة في المسابقات المباشرة"
        : "هذه الخطوة تُنفذ مرة واحدة فقط لإنشاء حساب المدير الوحيد";

  const errorMessage =
    validationError ??
    (activeMutation.error
      ? getErrorMessage(activeMutation.error)
      : null);

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-6 shadow-sm sm:p-8">
        <div className="mb-4 flex justify-end">
          <ThemeSwitcher />
        </div>
        <div className="mb-6 text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-teal-700 text-white">
            {mode === "login" ? (
              <LogIn className="h-6 w-6" />
            ) : mode === "register" ? (
              <UserPlus className="h-6 w-6" />
            ) : (
              <ShieldCheck className="h-6 w-6" />
            )}
          </div>
          <h1 className="text-2xl font-semibold text-zinc-900 dark:text-zinc-50">
            {title}
          </h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">{subtitle}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="username">اسم المستخدم</Label>
            <Input
              id="username"
              dir="ltr"
              className="text-left"
              placeholder="ahmed_99"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          {mode !== "login" && (
            <div className="space-y-2">
              <Label htmlFor="name">الاسم الظاهر</Label>
              <Input
                id="name"
                placeholder="أحمد"
                value={name}
                onChange={(e) => setName(e.target.value)}
                autoComplete="name"
                required
              />
            </div>
          )}

          <div className="space-y-2">
            <Label htmlFor="password">كلمة المرور</Label>
            <Input
              id="password"
              type="password"
              dir="ltr"
              className="text-left"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              required
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
            >
              {errorMessage}
            </div>
          )}

          <Button
            type="submit"
            disabled={activeMutation.isPending}
            className="w-full bg-teal-700 hover:bg-teal-800 text-white"
          >
            {activeMutation.isPending ? (
              <span className="inline-flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                جارٍ تنفيذ الطلب
              </span>
            ) : mode === "login" ? (
              "دخول"
            ) : mode === "register" ? (
              "تسجيل الحساب"
            ) : (
              "إنشاء حساب المدير"
            )}
          </Button>
        </form>

        <div className="mt-6 text-center text-sm text-zinc-600 dark:text-zinc-400 space-y-2">
          {mode === "login" && (
            <p>
              ليس لديك حساب؟{" "}
              <Link
                to="/register"
                className="font-semibold text-teal-700 hover:underline"
              >
                أنشئ حساب لاعب
              </Link>
            </p>
          )}
          {mode === "register" && (
            <p>
              لديك حساب بالفعل؟{" "}
              <Link
                to="/login"
                className="font-semibold text-teal-700 hover:underline"
              >
                تسجيل الدخول
              </Link>
            </p>
          )}
          {mode === "login" && !hasManager && (
            <p>
              إعداد أولي:{" "}
              <Link
                to="/setup"
                className="font-semibold text-amber-700 hover:underline"
              >
                تعيين مدير المسابقة
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
