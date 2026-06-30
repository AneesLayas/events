import { PrismaClient } from "@prisma/client";
import { randomBytes } from "crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("🧹 Cleaning up previous fake data...");

  // Delete previous test data
  await prisma.scheduledDay.deleteMany({});
  await prisma.eventRegistration.deleteMany({});
  
  await prisma.event.deleteMany({
    where: { id: { in: ["test-event-001", "test-event-002", "test-event-003"] } }
  });

  await prisma.doctor.deleteMany({
    where: { name: { startsWith: "Dr. Test" } }
  });

  console.log("🌱 Seeding realistic events and doctors...");

  // 1. Create 3 events with realistic Libyan/regional context
  const events = [
    {
      id: "real-event-001",
      name: "Libya International Medical Conference",
      startDate: new Date("2026-06-20T00:00:00Z"),
      endDate: new Date("2026-06-25T00:00:00Z"),
      location: "Corinthia Hotel, Tripoli",
      description: "Annual multi-specialty medical conference focusing on recent advancements.",
      timezone: "Africa/Tripoli",
      capacityPerDay: 80,
    },
    {
      id: "real-event-002",
      name: "Benghazi Cardiology Symposium",
      startDate: new Date("2026-07-10T00:00:00Z"),
      endDate: new Date("2026-07-14T00:00:00Z"),
      location: "Tibesti Hotel, Benghazi",
      description: "Advanced cardiovascular symposium for specialists across the region.",
      timezone: "Africa/Tripoli",
      capacityPerDay: 50,
    },
    {
      id: "real-event-003",
      name: "Misrata Pediatric Workshop",
      startDate: new Date("2026-08-05T00:00:00Z"),
      endDate: new Date("2026-08-08T00:00:00Z"),
      location: "Misrata Central Hospital",
      description: "Intensive training workshop for pediatricians and neonatologists.",
      timezone: "Africa/Tripoli",
      capacityPerDay: 40,
    }
  ];

  const createdEvents = [];
  for (const e of events) {
    const event = await prisma.event.upsert({
      where: { id: e.id },
      update: {},
      create: e,
    });
    createdEvents.push(event);
    console.log(`✅ Created event: ${event.name}`);
  }

  // 2. Realistic Doctor Names
  const realisticNames = [
    "Dr. Ahmed Benali", "Dr. Fatima Omar", "Dr. Khalil Mansour", "Dr. Aisha Tarhouni",
    "Dr. Mohammed Al-Fasi", "Dr. Salma Zidan", "Dr. Youssef El-Sherif", "Dr. Khadija Ben Ali",
    "Dr. Ibrahim Nouri", "Dr. Nadia Salem", "Dr. Ali Gheriani", "Dr. Sara Abushawashi",
    "Dr. Hassan El-Mabrouk", "Dr. Mariam Gaddafi", "Dr. Omar Zawam", "Dr. Huda Al-Werfalli",
    "Dr. Tarek Ben Sasi", "Dr. Laila Al-Zubi", "Dr. Mustafa El-Kikli", "Dr. Amina El-Abed",
    "Dr. Salah Shembesh", "Dr. Rania Al-Ageli", "Dr. Kamal Ezzat", "Dr. Zainab Bugaighis",
    "Dr. Walid Al-Suweihli", "Dr. Reem Al-Hasi", "Dr. Nader El-Obeidi", "Dr. Safia Al-Barghathi",
    "Dr. Faraj El-Majberi", "Dr. Muna El-Tajouri", "Dr. Sami Al-Fitouri", "Dr. Nour Al-Huda",
    "Dr. Adel El-Ghannai", "Dr. Samira El-Mahdi", "Dr. Hisham Al-Qmati", "Dr. Wafa El-Fakhri",
    "Dr. Rami Al-Senussi", "Dr. Hind Al-Bahloul", "Dr. Jamal El-Kout", "Dr. Asma Al-Ghwail",
    "Dr. Fathi Al-Zarrouq", "Dr. Bushra El-Dabbar", "Dr. Mahmoud Al-Sheikhi", "Dr. Hala Al-Misrati",
    "Dr. Khaled El-Hamidi", "Dr. Amira Al-Ghmari", "Dr. Suleiman Al-Qaddafi", "Dr. Nabila El-Feitouri",
    "Dr. Anas Al-Maghrabi", "Dr. Ibtisam El-Sharif"
  ];

  const specialties = ["General Practice", "Cardiology", "Neurology", "Pediatrics", "Orthopedics", "Internal Medicine", "Surgery", "Dermatology"];

  const doctors = [];
  for (let i = 0; i < 50; i++) {
    // Generate a unique 7-digit realistic Libyan mobile number prefix (091 or 092)
    const prefix = i % 2 === 0 ? "091" : "092";
    const num = String(3000000 + i).padStart(7, '0');
    const phone = `+218${prefix.substring(1)}${num}`; // +218913000000
    
    const doctor = await prisma.doctor.upsert({
      where: { whatsappNumber: phone },
      update: {},
      create: {
        name: realisticNames[i],
        whatsappNumber: phone,
        specialty: specialties[i % specialties.length],
        whatsappOptIn: i % 10 !== 0, // 90% opt-in
        optInRecordedAt: new Date(),
      },
    });
    doctors.push(doctor);
  }
  console.log(`✅ Created ${doctors.length} realistic doctors`);

  // 3. Assign some doctors to the first event (June 20 - 25) to help test the system
  console.log("📅 Scheduling doctors to the events...");
  const firstEvent = createdEvents[0];
  let doctorIdx = 0;
  
  // Assign 7 doctors per day from June 20 to June 25 for the first event
  for (let dayOffset = 0; dayOffset <= 5; dayOffset++) {
    const date = new Date("2026-06-20T00:00:00Z");
    date.setDate(date.getDate() + dayOffset);
    
    for (let j = 0; j < 7; j++) {
      if (doctorIdx >= doctors.length) break;
      
      const doc = doctors[doctorIdx++];
      
      const registration = await prisma.eventRegistration.upsert({
        where: {
          doctorId_eventId: {
            doctorId: doc.id,
            eventId: firstEvent.id,
          },
        },
        update: {},
        create: {
          doctorId: doc.id,
          eventId: firstEvent.id,
          qrToken: randomBytes(32).toString("hex"),
          status: "PENDING",
        },
      });

      await prisma.scheduledDay.upsert({
        where: {
          registrationId_attendanceDate: {
            registrationId: registration.id,
            attendanceDate: date,
          },
        },
        update: {},
        create: {
          registrationId: registration.id,
          attendanceDate: date,
        },
      });
    }
  }

  console.log("🎉 Realistic seed completed!");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
