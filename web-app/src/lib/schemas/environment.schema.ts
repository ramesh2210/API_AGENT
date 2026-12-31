import { z } from 'zod';

export const authConfigSchema = z.object({
    type: z.enum(['none', 'basic', 'bearer', 'apiKey', 'oauth2']),
    credentials: z.object({
        username: z.string().optional(),
        password: z.string().optional(),
        token: z.string().optional(),
        headerName: z.string().optional(),
        headerValue: z.string().optional(),
    }).optional(),
}).refine((data) => {
    if (data.type === 'basic') {
        return data.credentials?.username && data.credentials?.password;
    }
    if (data.type === 'bearer') {
        return data.credentials?.token;
    }
    if (data.type === 'apiKey') {
        return data.credentials?.headerName && data.credentials?.headerValue;
    }
    return true;
}, {
    message: "Required credentials missing for selected auth type"
});

export const environmentSchema = z.object({
    specId: z.string().min(1, "Spec is required"),
    name: z.string().min(2, "Name must be at least 2 characters"),
    description: z.string().optional(),
    baseUrl: z.string()
        .url("Must be a valid URL")
        .refine((url) => url.startsWith('https://') || url.startsWith('http://'), {
            message: "Must start with http:// or https://"
        }),
    authConfig: authConfigSchema.optional(),
    defaultHeaders: z.record(z.string()).optional(),
});

export type EnvironmentFormData = z.infer<typeof environmentSchema>;
