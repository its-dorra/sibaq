import { z } from "zod";

export const usernameSchema = z
  .string()
  .trim()
  .min(3, "اسم المستخدم يجب أن يكون ٣ أحرف على الأقل")
  .max(32, "اسم المستخدم يجب ألا يتجاوز ٣٢ حرفاً")
  .regex(
    /^[a-zA-Z0-9_.-]+$/,
    "اسم المستخدم يقبل أحرفاً إنجليزية وأرقاماً و(_ . -) فقط",
  );

export const passwordSchema = z
  .string()
  .min(6, "كلمة المرور يجب أن تكون ٦ أحرف على الأقل")
  .max(128, "كلمة المرور طويلة جداً");

export const loginSchema = z.object({
  username: usernameSchema,
  password: passwordSchema,
});

export const registerSchema = z.object({
  username: usernameSchema,
  name: z
    .string()
    .trim()
    .min(2, "الاسم الظاهر يجب أن يكون حرفين على الأقل")
    .max(50, "الاسم الظاهر يجب ألا يتجاوز ٥٠ حرفاً"),
  password: passwordSchema,
});

export const bootstrapManagerSchema = registerSchema;

export const resetPlayerPasswordSchema = z.object({
  userId: z.string().min(1, "معرّف اللاعب مطلوب"),
  newPassword: passwordSchema,
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type BootstrapManagerInput = z.infer<typeof bootstrapManagerSchema>;
export type ResetPlayerPasswordInput = z.infer<
  typeof resetPlayerPasswordSchema
>;
