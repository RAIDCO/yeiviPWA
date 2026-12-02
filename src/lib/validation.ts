import { z } from "zod";

export const bookStatusEnum = z.enum(["LEYENDO", "POR_LEER", "TERMINADO"]);

const safeCoverUrl = z
  .string()
  .trim()
  .url("URL de portada inválida")
  .refine(
    (u) => u.startsWith("https://") || u.startsWith("http://"),
    "Solo se permiten URLs HTTP/HTTPS"
  )
  .nullable()
  .optional();

export const createBookSchema = z.object({
  clientId: z.string().trim().min(4).max(100).optional(),
  title: z
    .string()
    .trim()
    .min(1, "Ingresa el título del libro")
    .max(160, "Máximo 160 caracteres"),
  author: z
    .string()
    .trim()
    .min(1, "Ingresa el nombre del autor")
    .max(120, "Máximo 120 caracteres"),
  status: bookStatusEnum.default("POR_LEER"),
  totalPages: z.number().int().min(1).max(10000).default(250),
  currentPage: z.number().int().min(0).max(10000).default(0),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  coverUrl: safeCoverUrl,
  publishYear: z.number().int().min(1000).max(2100).nullable().optional(),
  lentTo: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(600).nullable().optional(),
});

export const updateBookSchema = z.object({
  title: z.string().trim().min(1).max(160).optional(),
  author: z.string().trim().min(1).max(120).optional(),
  status: bookStatusEnum.optional(),
  totalPages: z.number().int().min(1).max(10000).optional(),
  currentPage: z.number().int().min(0).max(10000).optional(),
  rating: z.number().int().min(1).max(5).nullable().optional(),
  coverUrl: safeCoverUrl,
  publishYear: z.number().int().min(1000).max(2100).nullable().optional(),
  lentTo: z.string().trim().max(80).nullable().optional(),
  notes: z.string().trim().max(600).nullable().optional(),
});

export const updateGoalSchema = z.object({
  annualGoal: z
    .number()
    .int()
    .min(1, "La meta mínima es 1 libro al año")
    .max(365, "Máximo 365 libros"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z.string().min(1, "Ingresa tu contraseña"),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Ingresa tu nombre").max(60),
  email: z.string().trim().toLowerCase().email("Correo inválido"),
  password: z
    .string()
    .min(6, "Usa al menos 6 caracteres para tu contraseña")
    .max(100),
  annualGoal: z.number().int().min(1).max(365).optional().default(12),
});
