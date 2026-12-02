import { BookStatus, PrismaClient } from "@prisma/client";
import { hashPassword } from "../src/lib/password";

const prisma = new PrismaClient();

async function main() {
  console.log("Sembrando biblioteca inicial de Estante en Supabase...");

  const demoUser = await prisma.user.upsert({
    where: { email: "demo@estante.app" },
    update: {},
    create: {
      name: "Alex Rivera",
      email: "demo@estante.app",
      passwordHash: hashPassword("Estante2026!"),
      annualGoal: 12,
    },
  });

  const now = new Date();
  const daysAgo = (days: number) => {
    const d = new Date(now);
    d.setDate(d.getDate() - days);
    return d;
  };

  const starterBooks = [
    {
      clientId: "seed-book-1",
      title: "Hábitos Atómicos",
      author: "James Clear",
      status: BookStatus.LEYENDO,
      totalPages: 322,
      currentPage: 198,
      rating: 5,
      coverUrl: "https://covers.openlibrary.org/b/id/12539702-M.jpg",
      publishYear: 2018,
      lentTo: null,
      notes: "«No subes al nivel de tus metas, caes al nivel de tus sistemas.»",
      finishedAt: null,
    },
    {
      clientId: "seed-book-2",
      title: "Clean Code",
      author: "Robert C. Martin",
      status: BookStatus.LEYENDO,
      totalPages: 444,
      currentPage: 145,
      rating: 4,
      coverUrl: "https://covers.openlibrary.org/b/id/8065615-M.jpg",
      publishYear: 2008,
      lentTo: null,
      notes: "Excelente capítulo sobre funciones pequeñas y nombres descriptivos.",
      finishedAt: null,
    },
    {
      clientId: "seed-book-3",
      title: "Pedro Páramo",
      author: "Juan Rulfo",
      status: BookStatus.TERMINADO,
      totalPages: 131,
      currentPage: 131,
      rating: 5,
      coverUrl: "https://covers.openlibrary.org/b/id/5419076-M.jpg",
      publishYear: 1955,
      lentTo: "Diego (compañero de carrera)",
      notes: "Atmósfera inolvidable. Lo presté el lunes pasado en clase.",
      finishedAt: daysAgo(14),
    },
    {
      clientId: "seed-book-4",
      title: "El Principito",
      author: "Antoine de Saint-Exupéry",
      status: BookStatus.TERMINADO,
      totalPages: 110,
      currentPage: 110,
      rating: 5,
      coverUrl: "https://covers.openlibrary.org/b/id/13499066-M.jpg",
      publishYear: 1943,
      lentTo: null,
      notes: "Relectura rápida en un viaje sin señal.",
      finishedAt: daysAgo(42),
    },
    {
      clientId: "seed-book-5",
      title: "Sapiens",
      author: "Yuval Noah Harari",
      status: BookStatus.TERMINADO,
      totalPages: 456,
      currentPage: 456,
      rating: 4,
      coverUrl: "https://covers.openlibrary.org/b/id/8634250-M.jpg",
      publishYear: 2011,
      lentTo: "Mariana",
      notes: "Muy claro sobre cómo los mitos compartidos permiten la cooperación.",
      finishedAt: daysAgo(68),
    },
    {
      clientId: "seed-book-6",
      title: "Cien años de soledad",
      author: "Gabriel García Márquez",
      status: BookStatus.POR_LEER,
      totalPages: 432,
      currentPage: 0,
      rating: null,
      coverUrl: "https://covers.openlibrary.org/b/id/12627383-M.jpg",
      publishYear: 1967,
      lentTo: null,
      notes: "Próxima lectura para vacaciones.",
      finishedAt: null,
    },
    {
      clientId: "seed-book-7",
      title: "Dune",
      author: "Frank Herbert",
      status: BookStatus.POR_LEER,
      totalPages: 605,
      currentPage: 0,
      rating: null,
      coverUrl: "https://covers.openlibrary.org/b/id/11481354-M.jpg",
      publishYear: 1965,
      lentTo: null,
      notes: null,
      finishedAt: null,
    },
  ];

  for (const book of starterBooks) {
    await prisma.book.upsert({
      where: { clientId: book.clientId },
      update: {},
      create: {
        ...book,
        userId: demoUser.id,
      },
    });
  }

  const count = await prisma.book.count({ where: { userId: demoUser.id } });
  console.log(`Listo: ${count} libros disponibles para ${demoUser.email}.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
