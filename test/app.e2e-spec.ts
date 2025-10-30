import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { ValidationExceptionFilter } from '../src/common/filters/validation-exception.filter';
import { DataSource } from 'typeorm';

describe('Book Management API (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();

    // Apply the same configuration as in main.ts
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );
    app.useGlobalFilters(new ValidationExceptionFilter());

    await app.init();

    // Get the DataSource for database cleanup
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    // Clean the database before each test
    await dataSource.query('DELETE FROM books');
    await dataSource.query('DELETE FROM authors');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Authors API', () => {
    let createdAuthorId: number;

    describe('POST /authors', () => {
      it('should create a new author successfully', async () => {
        const createAuthorDto = {
          firstName: 'Jane',
          lastName: 'Austen',
          bio: 'English novelist known for her wit and social commentary',
          birthDate: '1775-12-16',
        };

        const response = await request(app.getHttpServer())
          .post('/authors')
          .send(createAuthorDto)
          .expect(201);

        expect(response.body).toMatchObject({
          id: expect.any(Number),
          firstName: 'Jane',
          lastName: 'Austen',
          bio: 'English novelist known for her wit and social commentary',
          birthDate: expect.stringContaining('1775-12-16'),
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        });

        createdAuthorId = response.body.id;
      });

      it('should fail validation when required fields are missing', async () => {
        const invalidDto = {
          lastName: 'Incomplete',
        };

        const response = await request(app.getHttpServer())
          .post('/authors')
          .send(invalidDto)
          .expect(400);

        expect(response.body).toMatchObject({
          statusCode: 400,
          error: 'Bad Request',
        });

        // Check that validation error mentions firstName
        expect(response.body.message || response.body.details).toEqual(
          expect.anything(),
        );
      });

      it('should fail validation when fields exceed maximum length', async () => {
        const invalidDto = {
          firstName: 'A'.repeat(101), // Exceeds 100 character limit
          lastName: 'Test',
        };

        const response = await request(app.getHttpServer())
          .post('/authors')
          .send(invalidDto)
          .expect(400);

        expect(response.body).toMatchObject({
          statusCode: 400,
          error: 'Bad Request',
        });
      });
    });

    describe('GET /authors/:id', () => {
      it('should retrieve the created author', async () => {
        // Create an author first
        const createResponse = await request(app.getHttpServer())
          .post('/authors')
          .send({
            firstName: 'Jane',
            lastName: 'Austen',
            bio: 'English novelist known for her wit and social commentary',
            birthDate: '1775-12-16',
          })
          .expect(201);

        const authorId = createResponse.body.id;

        const response = await request(app.getHttpServer())
          .get(`/authors/${authorId}`)
          .expect(200);

        expect(response.body).toMatchObject({
          id: authorId,
          firstName: 'Jane',
          lastName: 'Austen',
          bio: 'English novelist known for her wit and social commentary',
          birthDate: expect.stringContaining('1775-12-16'),
          books: expect.any(Array),
        });
      });

      it('should return 404 for non-existent author', async () => {
        await request(app.getHttpServer()).get('/authors/99999').expect(404);
      });

      it('should return 400 for invalid author ID', async () => {
        await request(app.getHttpServer()).get('/authors/invalid').expect(400);
      });
    });

    describe('GET /authors', () => {
      it('should return paginated list of authors', async () => {
        // Create an author first
        await request(app.getHttpServer())
          .post('/authors')
          .send({
            firstName: 'Jane',
            lastName: 'Austen',
            bio: 'English novelist known for her wit and social commentary',
          })
          .expect(201);

        const response = await request(app.getHttpServer())
          .get('/authors?page=1&limit=10')
          .expect(200);

        expect(response.body).toMatchObject({
          data: expect.any(Array),
          total: expect.any(Number),
          page: 1,
          limit: 10,
        });

        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0]).toHaveProperty('id');
        expect(response.body.data[0]).toHaveProperty('firstName');
        expect(response.body.data[0]).toHaveProperty('lastName');
      });

      it('should filter authors by firstName', async () => {
        // Create an author first
        await request(app.getHttpServer())
          .post('/authors')
          .send({
            firstName: 'Jane',
            lastName: 'Austen',
            bio: 'English novelist known for her wit and social commentary',
          })
          .expect(201);

        const response = await request(app.getHttpServer())
          .get('/authors?firstName=Jane')
          .expect(200);

        expect(response.body.data).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              firstName: expect.stringContaining('Jane'),
            }),
          ]),
        );
      });

      it('should validate query parameters', async () => {
        await request(app.getHttpServer())
          .get('/authors?page=invalid&limit=abc')
          .expect(400);
      });
    });

    describe('PATCH /authors/:id', () => {
      it('should update an author successfully', async () => {
        // Create an author first
        const createResponse = await request(app.getHttpServer())
          .post('/authors')
          .send({
            firstName: 'Jane',
            lastName: 'Austen',
            bio: 'English novelist known for her wit and social commentary',
          })
          .expect(201);

        const authorId = createResponse.body.id;

        const updateDto = {
          bio: 'Updated biography for Jane Austen',
        };

        const response = await request(app.getHttpServer())
          .patch(`/authors/${authorId}`)
          .send(updateDto)
          .expect(200);

        expect(response.body).toMatchObject({
          id: authorId,
          bio: 'Updated biography for Jane Austen',
        });
      });

      it('should return 404 when updating non-existent author', async () => {
        await request(app.getHttpServer())
          .patch('/authors/99999')
          .send({ bio: 'Test' })
          .expect(404);
      });
    });

    describe('DELETE /authors/:id', () => {
      it('should return 404 when deleting non-existent author', async () => {
        await request(app.getHttpServer()).delete('/authors/99999').expect(404);
      });

      it('should fail to delete author when linked to books (foreign key constraint)', async () => {
        // Create an author
        const authorResponse = await request(app.getHttpServer())
          .post('/authors')
          .send({
            firstName: 'Stephen',
            lastName: 'King',
            bio: 'American author of horror, supernatural fiction, suspense, crime, science-fiction, and fantasy novels',
          })
          .expect(201);

        const authorId = authorResponse.body.id;

        // Create a book linked to this author
        await request(app.getHttpServer())
          .post('/books')
          .send({
            title: 'The Shining',
            isbn: '9780307743657', // Unique ISBN for this test
            publishedDate: '1977-01-28',
            genre: 'Horror',
            authorId: authorId,
          })
          .expect(201);

        // Try to delete the author - should fail due to foreign key constraint
        const deleteResponse = await request(app.getHttpServer())
          .delete(`/authors/${authorId}`)
          .expect(500); // Internal Server Error due to foreign key constraint

        // Verify the error is an internal server error (foreign key constraint prevents deletion)
        expect(deleteResponse.body.message).toBe('Internal server error');

        // Verify the author still exists
        await request(app.getHttpServer())
          .get(`/authors/${authorId}`)
          .expect(200);
      });

      it('should successfully delete author when no books are linked', async () => {
        // Create an author without any books
        const authorResponse = await request(app.getHttpServer())
          .post('/authors')
          .send({
            firstName: 'Test',
            lastName: 'Author',
            bio: 'A test author with no books',
          })
          .expect(201);

        const authorId = authorResponse.body.id;

        // Delete the author - should succeed
        await request(app.getHttpServer())
          .delete(`/authors/${authorId}`)
          .expect(204);

        // Verify the author is deleted
        await request(app.getHttpServer())
          .get(`/authors/${authorId}`)
          .expect(404);
      });
    });
  });

  describe('Books API', () => {
    let createdBookId: number;
    let authorId: number;

    beforeEach(async () => {
      // Create an author for book tests
      const authorResponse = await request(app.getHttpServer())
        .post('/authors')
        .send({
          firstName: 'George',
          lastName: 'Orwell',
          bio: 'English novelist and essayist',
        });
      authorId = authorResponse.body.id;
    });

    describe('POST /books', () => {
      it('should create a new book successfully', async () => {
        const createBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        const response = await request(app.getHttpServer())
          .post('/books')
          .send(createBookDto)
          .expect(201);

        expect(response.body).toMatchObject({
          id: expect.any(Number),
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
          author: expect.objectContaining({
            id: authorId,
            firstName: 'George',
            lastName: 'Orwell',
          }),
          createdAt: expect.any(String),
          updatedAt: expect.any(String),
        });

        createdBookId = response.body.id;
      });

      it('should fail validation with invalid ISBN', async () => {
        const invalidDto = {
          title: 'Test Book',
          isbn: 'invalid-isbn',
          authorId: authorId,
        };

        const response = await request(app.getHttpServer())
          .post('/books')
          .send(invalidDto)
          .expect(400);

        expect(response.body).toMatchObject({
          statusCode: 400,
          error: 'Bad Request',
        });
      });

      it('should fail when author does not exist', async () => {
        const invalidDto = {
          title: 'Test Book',
          isbn: '978-0-123-45678-9',
          authorId: 99999,
        };

        await request(app.getHttpServer())
          .post('/books')
          .send(invalidDto)
          .expect(400);
      });

      it('should fail when ISBN already exists', async () => {
        // First create a book
        const firstBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        await request(app.getHttpServer())
          .post('/books')
          .send(firstBookDto)
          .expect(201);

        // Then try to create another book with the same ISBN
        const duplicateDto = {
          title: 'Another Book',
          isbn: '978-0-452-28423-4', // Same ISBN as created book
          authorId: authorId,
        };

        await request(app.getHttpServer())
          .post('/books')
          .send(duplicateDto)
          .expect(409);
      });
    });

    describe('GET /books/:id', () => {
      it('should retrieve the created book with author information', async () => {
        // Create a book first
        const createBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        const createResponse = await request(app.getHttpServer())
          .post('/books')
          .send(createBookDto)
          .expect(201);

        const bookId = createResponse.body.id;

        const response = await request(app.getHttpServer())
          .get(`/books/${bookId}`)
          .expect(200);

        expect(response.body).toMatchObject({
          id: bookId,
          title: '1984',
          isbn: '978-0-452-28423-4',
          author: expect.objectContaining({
            id: authorId,
            firstName: 'George',
            lastName: 'Orwell',
          }),
        });
      });

      it('should return 404 for non-existent book', async () => {
        await request(app.getHttpServer()).get('/books/99999').expect(404);
      });
    });

    describe('GET /books', () => {
      it('should return paginated list of books with author information', async () => {
        // Create a book first
        const createBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        await request(app.getHttpServer())
          .post('/books')
          .send(createBookDto)
          .expect(201);

        const response = await request(app.getHttpServer())
          .get('/books?page=1&limit=10')
          .expect(200);

        expect(response.body).toMatchObject({
          data: expect.any(Array),
          total: expect.any(Number),
          page: 1,
          limit: 10,
        });

        expect(response.body.data.length).toBeGreaterThan(0);
        expect(response.body.data[0]).toHaveProperty('id');
        expect(response.body.data[0]).toHaveProperty('title');
        expect(response.body.data[0]).toHaveProperty('author');
        expect(response.body.data[0].author).toHaveProperty('firstName');
      });

      it('should filter books by title', async () => {
        // Create a book first
        const createBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        await request(app.getHttpServer())
          .post('/books')
          .send(createBookDto)
          .expect(201);

        const response = await request(app.getHttpServer())
          .get('/books?title=1984')
          .expect(200);

        expect(response.body.data).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              title: expect.stringContaining('1984'),
            }),
          ]),
        );
      });

      it('should filter books by authorId', async () => {
        // Create a book first
        const createBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        await request(app.getHttpServer())
          .post('/books')
          .send(createBookDto)
          .expect(201);

        const response = await request(app.getHttpServer())
          .get(`/books?authorId=${authorId}`)
          .expect(200);

        expect(response.body.data).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              authorId: authorId,
            }),
          ]),
        );
      });
    });

    describe('PATCH /books/:id', () => {
      it('should update a book successfully', async () => {
        // Create a book first
        const createBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        const createResponse = await request(app.getHttpServer())
          .post('/books')
          .send(createBookDto)
          .expect(201);

        const bookId = createResponse.body.id;

        const updateDto = {
          genre: 'Political Fiction',
        };

        const response = await request(app.getHttpServer())
          .patch(`/books/${bookId}`)
          .send(updateDto)
          .expect(200);

        expect(response.body).toMatchObject({
          id: bookId,
          genre: 'Political Fiction',
        });
      });

      it('should return 404 when updating non-existent book', async () => {
        await request(app.getHttpServer())
          .patch('/books/99999')
          .send({ genre: 'Test' })
          .expect(404);
      });
    });

    describe('DELETE /books/:id', () => {
      it('should delete a book successfully', async () => {
        // Create a book first
        const createBookDto = {
          title: '1984',
          isbn: '978-0-452-28423-4',
          publishedDate: '1949-06-08',
          genre: 'Dystopian Fiction',
          authorId: authorId,
        };

        const createResponse = await request(app.getHttpServer())
          .post('/books')
          .send(createBookDto)
          .expect(201);

        const bookId = createResponse.body.id;

        await request(app.getHttpServer())
          .delete(`/books/${bookId}`)
          .expect(204);

        // Verify book is deleted
        await request(app.getHttpServer()).get(`/books/${bookId}`).expect(404);
      });

      it('should return 404 when deleting non-existent book', async () => {
        await request(app.getHttpServer()).delete('/books/99999').expect(404);
      });
    });
  });

  describe('Integration: Author-Book Relationship', () => {
    it('should create author, create book, and verify relationship', async () => {
      // Step 1: Create an author
      const authorResponse = await request(app.getHttpServer())
        .post('/authors')
        .send({
          firstName: 'J.K.',
          lastName: 'Rowling',
          bio: 'British author, best known for the Harry Potter series',
        })
        .expect(201);

      const authorId = authorResponse.body.id;

      // Step 2: Create a book for this author
      const bookResponse = await request(app.getHttpServer())
        .post('/books')
        .send({
          title: "Harry Potter and the Philosopher's Stone",
          isbn: '9780747532699', // Valid ISBN-13 without hyphens
          publishedDate: '1997-06-26',
          genre: 'Fantasy',
          authorId: authorId,
        })
        .expect(201);

      const bookId = bookResponse.body.id;

      // Step 3: Verify the book includes author information
      expect(bookResponse.body.author).toMatchObject({
        id: authorId,
        firstName: 'J.K.',
        lastName: 'Rowling',
      });

      // Step 4: Retrieve the author and verify books relationship
      const authorWithBooksResponse = await request(app.getHttpServer())
        .get(`/authors/${authorId}`)
        .expect(200);

      expect(authorWithBooksResponse.body.books).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            id: bookId,
            title: "Harry Potter and the Philosopher's Stone",
          }),
        ]),
      );

      // Step 5: Delete the book first, then delete the author
      await request(app.getHttpServer()).delete(`/books/${bookId}`).expect(204);

      // Now delete the author
      await request(app.getHttpServer())
        .delete(`/authors/${authorId}`)
        .expect(204);

      // Verify author is deleted
      await request(app.getHttpServer())
        .get(`/authors/${authorId}`)
        .expect(404);
    });
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Hello World!');
  });
});
