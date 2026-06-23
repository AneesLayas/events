import { PrismaClient } from '@prisma/client'
const prisma = new PrismaClient()
async function main() {
  const events = await prisma.event.findMany({ include: { attendances: true } })
  for (const e of events) {
    console.log(e.name, e.attendances.map(a => a.status).slice(0, 5))
  }
}
main().then(() => process.exit(0))
