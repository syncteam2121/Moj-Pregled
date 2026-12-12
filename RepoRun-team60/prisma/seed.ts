import { db } from "../lib/db";
import { hash } from "../lib/eid";
import { medical } from "../lib/history";
const patients = [
  ["Петар Николов", "petar@example.com", "Pacient!01", "9900000000001"],
  ["Марија Георгиева", "marija@example.com", "Pacient!02", "9900000000002"],
  ["Бесник Селими", "besnik@example.com", "Pacient!03", "9900000000003"],
  ["Ивана Димовска", "ivana@example.com", "Pacient!04", "9900000000004"],
  ["Стефан Јованов", "stefan@example.com", "Pacient!05", "9900000000005"],
  ["Билјана Петрова", "biljana@example.com", "Pacient!06", "9900000000006"],
  ["Драган Стевковски", "dragan@example.com", "Pacient!07", "9900000000007"],
  ["Теута Зекири", "teuta@example.com", "Pacient!08", "9900000000008"],
  ["Никола Ангелов", "nikola@example.com", "Pacient!09", "9900000000009"],
  ["Весна Тодорова", "vesna@example.com", "Pacient!10", "9900000000010"],
];
const doctors = [
  [
    "д-р Елена Стојановска",
    "lekar101@example.com",
    "Lekar!101",
    "9800000000001",
    "101",
    "Скопје",
    "Липа",
  ],
  [
    "д-р Александар Ристов",
    "lekar102@example.com",
    "Lekar!102",
    "9800000000002",
    "102",
    "Битола",
    "Пелистер",
  ],
  [
    "д-р Аријана Исмаили",
    "lekar103@example.com",
    "Lekar!103",
    "9800000000003",
    "103",
    "Тетово",
    "Шара",
  ],
  [
    "д-р Дејан Марков",
    "lekar104@example.com",
    "Lekar!104",
    "9800000000004",
    "104",
    "Охрид",
    "Билјана",
  ],
  [
    "д-р Емилија Јовеска",
    "lekar105@example.com",
    "Lekar!105",
    "9800000000005",
    "105",
    "Прилеп",
    "Мермер",
  ],
  [
    "д-р Илир Демири",
    "lekar106@example.com",
    "Lekar!106",
    "9800000000006",
    "106",
    "Куманово",
    "Извор",
  ],
  [
    "д-р Симона Костова",
    "lekar107@example.com",
    "Lekar!107",
    "9800000000007",
    "107",
    "Штип",
    "Брегалница",
  ],
  [
    "д-р Филип Андонов",
    "lekar108@example.com",
    "Lekar!108",
    "9800000000008",
    "108",
    "Струмица",
    "Беласица",
  ],
  [
    "д-р Ана Цветковска",
    "lekar109@example.com",
    "Lekar!109",
    "9800000000009",
    "109",
    "Велес",
    "Вардар",
  ],
  [
    "д-р Мирјана Трајкова",
    "lekar110@example.com",
    "Lekar!110",
    "9800000000010",
    "110",
    "Кавадарци",
    "Тиквеш",
  ],
];
const records: [number, string, string, string, string, string?][] = [
  [
    1,
    "2026-03-12",
    "главоболка, вртоглавица",
    "нерегулиран крвен притисок (165/100)",
    "корекција на амлодипин",
  ],
  [
    1,
    "2025-09-04",
    "болка во крстот",
    "лумбаго",
    "мирување, физикална терапија",
  ],
  [2, "2026-04-18", "кивање, чешање на очите", "сезонски ринитис", "лоратадин"],
  [
    3,
    "2026-06-02",
    "жед, замор",
    "лошо регулиран дијабетес",
    "зголемен метформин",
    "HbA1c 8,4 %",
  ],
  [
    4,
    "2026-01-21",
    "силна еднострана главоболка, гадење",
    "мигрена",
    "ибупрофен, дневник на напади",
  ],
  [
    4,
    "2026-08-15",
    "главоболка со осетливост на светло",
    "мигрена",
    "упат за невролог",
  ],
  [
    5,
    "2025-11-10",
    "кашлица, свирење во градите",
    "егзацербација на астма",
    "инхалационен кортикостероид 2 недели",
  ],
  [
    6,
    "2026-05-07",
    "болка во колената",
    "остеоартритис",
    "парацетамол, физикална терапија",
  ],
  [
    6,
    "2026-10-14",
    "замор, контрола",
    "хипотиреоза",
    "корекција на доза",
    "TSH 5,8 mIU/L",
  ],
  [
    7,
    "2026-02-23",
    "стегање во градите при напор",
    "стабилна ангина",
    "упат за кардиолог",
  ],
  [
    8,
    "2026-07-30",
    "црвенило и чешање на дланките",
    "контактен дерматитис",
    "локален кортикостероид",
  ],
  [
    10,
    "2026-09-09",
    "печење во желудникот",
    "рефлукс",
    "пантопразол, режим на исхрана",
  ],
];
async function seed() {
  for (const group of [patients, doctors]) {
    for (const [
      i,
      [name, email, password, pin, code, city, clinic],
    ] of group.entries()) {
      const id = i + 1;
      const profile = code
        ? {
            doctor: {
              create: { id, name, code, city, clinic, hours: { create: {} } },
            },
          }
        : { patient: { create: { id, name } } };
      await db.account.upsert({
        where: { pin },
        update: {},
        create: { pin, email, hash: await hash(password), ...profile },
      });
    }
  }
  for (const [
    i,
    [patient, date, symptoms, diagnosis, therapy, labs],
  ] of records.entries()) {
    const id = i + 1,
      data = {
        pin: patients[patient - 1][3],
        date,
        symptoms,
        diagnosis,
        therapy,
        labs,
      };
    await medical.medicalHistory.upsert({
      where: { id },
      update: data,
      create: { id, ...data },
    });
  }
}
seed().finally(() => Promise.all([db.$disconnect(), medical.$disconnect()]));
