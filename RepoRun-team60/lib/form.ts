import { z } from "zod";
const required = z
  .string()
  .trim()
  .min(1, "Пополнете го полето.")
  .max(3000, "Најмногу 3000 знаци.");
export const form = z.object({
  name: required.regex(/^\S+\s+\S+$/, "Внесете име и презиме."),
  pin: z.string().regex(/^\d{13}$/, "Внесете точно 13 цифри."),
  code: z.string().regex(/^\d{3}$/, "Проверете ја шифрата."),
  slot: z.string().length(16),
  symptoms: required,
  drugs: required,
  details: required,
  consent: z.literal(true, {
    errorMap: () => ({ message: "Потребна е согласност." }),
  }),
});
export const link = (origin: string, code: string) =>
  origin + "/pregled?lekar=" + encodeURIComponent(code);
export const urgent = (s: string) =>
  /(бол\S* (?:во |зад )?град|стегање во град|отежнат\S* диш|тешко диш|не можам да диш|губење (?:на )?свест|обилно крвар)/iu.test(
    s.replace(/\s+/g, " "),
  );
