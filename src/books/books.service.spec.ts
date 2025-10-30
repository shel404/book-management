import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { BooksService } from './books.service';
import { Book } from './entities/book.entity';
import { Author } from '../authors/entities/author.entity';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';

describe('BooksService', () => {
  let service: BooksService;
  let bookRepository: Repository<Book>;
  let authorRepository: Repository<Author>;

  const mockBookRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findAndCount: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  const mockAuthorRepository = {
    findOne: jest.fn(),
  };

  const mockAuthor: Author = {
    id: 1,
    firstName: 'John',
    lastName: 'Doe',
    bio: 'A great author',
    birthDate: new Date('1980-01-01'),
    createdAt: new Date(),
    updatedAt: new Date(),
    books: [],
  };

  const mockBook: Book = {
    id: 1,
    title: 'Test Book',
    isbn: '978-3-16-148410-0',
    publishedDate: new Date('2023-01-01'),
    genre: 'Fiction',
    author: mockAuthor,
    authorId: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BooksService,
        {
          provide: getRepositoryToken(Book),
          useValue: mockBookRepository,
        },
        {
          provide: getRepositoryToken(Author),
          useValue: mockAuthorRepository,
        },
      ],
    }).compile();

    service = module.get<BooksService>(BooksService);
    bookRepository = module.get<Repository<Book>>(getRepositoryToken(Book));
    authorRepository = module.get<Repository<Author>>(
      getRepositoryToken(Author),
    );
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    const createBookDto: CreateBookDto = {
      title: 'Test Book',
      isbn: '978-3-16-148410-0',
      publishedDate: '2023-01-01',
      genre: 'Fiction',
      authorId: 1,
    };

    it('should create a book successfully', async () => {
      mockAuthorRepository.findOne.mockResolvedValue(mockAuthor);
      mockBookRepository.findOne.mockResolvedValue(null); // No existing book with same ISBN
      mockBookRepository.create.mockReturnValue(mockBook);
      mockBookRepository.save.mockResolvedValue(mockBook);

      // Mock the findOne call in the service's findOne method
      jest.spyOn(service, 'findOne').mockResolvedValue(mockBook);

      const result = await service.create(createBookDto);

      expect(mockAuthorRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
      });
      expect(mockBookRepository.findOne).toHaveBeenCalledWith({
        where: { isbn: '978-3-16-148410-0' },
      });
      expect(mockBookRepository.create).toHaveBeenCalledWith({
        title: 'Test Book',
        isbn: '978-3-16-148410-0',
        publishedDate: new Date('2023-01-01'),
        genre: 'Fiction',
        authorId: 1,
      });
      expect(result).toEqual(mockBook);
    });

    it('should create a book without optional fields', async () => {
      const minimalDto: CreateBookDto = {
        title: 'Minimal Book',
        isbn: '978-3-16-148410-1',
        authorId: 1,
      };

      const minimalBook = {
        ...mockBook,
        publishedDate: undefined,
        genre: undefined,
      };

      mockAuthorRepository.findOne.mockResolvedValue(mockAuthor);
      mockBookRepository.findOne.mockResolvedValue(null);
      mockBookRepository.create.mockReturnValue(minimalBook);
      mockBookRepository.save.mockResolvedValue(minimalBook);
      jest.spyOn(service, 'findOne').mockResolvedValue(minimalBook);

      const result = await service.create(minimalDto);

      expect(mockBookRepository.create).toHaveBeenCalledWith({
        title: 'Minimal Book',
        isbn: '978-3-16-148410-1',
        genre: undefined,
        authorId: 1,
      });
      expect(result).toEqual(minimalBook);
    });

    it('should throw BadRequestException when author does not exist', async () => {
      mockAuthorRepository.findOne.mockResolvedValue(null);

      await expect(service.create(createBookDto)).rejects.toThrow(
        BadRequestException,
      );
      expect(mockAuthorRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
      });
    });

    it('should throw ConflictException when ISBN already exists', async () => {
      mockAuthorRepository.findOne.mockResolvedValue(mockAuthor);
      mockBookRepository.findOne.mockResolvedValue(mockBook); // Existing book with same ISBN

      await expect(service.create(createBookDto)).rejects.toThrow(
        ConflictException,
      );
      expect(mockBookRepository.findOne).toHaveBeenCalledWith({
        where: { isbn: '978-3-16-148410-0' },
      });
    });

    it('should handle database constraint errors', async () => {
      mockAuthorRepository.findOne.mockResolvedValue(mockAuthor);
      mockBookRepository.findOne.mockResolvedValue(null);
      mockBookRepository.create.mockReturnValue(mockBook);
      mockBookRepository.save.mockRejectedValue({
        code: 'SQLITE_CONSTRAINT_UNIQUE',
      });

      await expect(service.create(createBookDto)).rejects.toThrow(
        ConflictException,
      );
    });
  });

  describe('findAll', () => {
    it('should return paginated books', async () => {
      const books = [mockBook];
      mockBookRepository.findAndCount.mockResolvedValue([books, 1]);

      const result = await service.findAll(1, 10);

      expect(mockBookRepository.findAndCount).toHaveBeenCalledWith({
        where: {},
        relations: ['author'],
        skip: 0,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual({
        data: books,
        total: 1,
        page: 1,
        limit: 10,
      });
    });

    it('should filter books by title', async () => {
      const books = [mockBook];
      mockBookRepository.findAndCount.mockResolvedValue([books, 1]);

      const result = await service.findAll(1, 10, 'Test');

      expect(mockBookRepository.findAndCount).toHaveBeenCalledWith({
        where: { title: expect.objectContaining({}) },
        relations: ['author'],
        skip: 0,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result.data).toEqual(books);
    });

    it('should filter books by ISBN', async () => {
      const books = [mockBook];
      mockBookRepository.findAndCount.mockResolvedValue([books, 1]);

      const result = await service.findAll(1, 10, undefined, '978-3');

      expect(mockBookRepository.findAndCount).toHaveBeenCalledWith({
        where: { isbn: expect.objectContaining({}) },
        relations: ['author'],
        skip: 0,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result.data).toEqual(books);
    });

    it('should filter books by authorId', async () => {
      const books = [mockBook];
      mockBookRepository.findAndCount.mockResolvedValue([books, 1]);

      const result = await service.findAll(1, 10, undefined, undefined, 1);

      expect(mockBookRepository.findAndCount).toHaveBeenCalledWith({
        where: { authorId: 1 },
        relations: ['author'],
        skip: 0,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result.data).toEqual(books);
    });
  });

  describe('findOne', () => {
    it('should return a book by id', async () => {
      mockBookRepository.findOne.mockResolvedValue(mockBook);

      const result = await service.findOne(1);

      expect(mockBookRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['author'],
      });
      expect(result).toEqual(mockBook);
    });

    it('should throw NotFoundException when book not found', async () => {
      mockBookRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
      expect(mockBookRepository.findOne).toHaveBeenCalledWith({
        where: { id: 999 },
        relations: ['author'],
      });
    });
  });

  describe('update', () => {
    const updateBookDto: UpdateBookDto = {
      title: 'Updated Book',
      genre: 'Mystery',
    };

    it('should update a book successfully', async () => {
      const updatedBook = {
        ...mockBook,
        title: 'Updated Book',
        genre: 'Mystery',
      };

      mockBookRepository.findOne.mockResolvedValueOnce(mockBook);
      mockBookRepository.update.mockResolvedValue({ affected: 1 });
      mockBookRepository.findOne.mockResolvedValueOnce(updatedBook);

      const result = await service.update(1, updateBookDto);

      expect(mockBookRepository.update).toHaveBeenCalledWith(1, updateBookDto);
      expect(result).toEqual(updatedBook);
    });

    it('should update book with publishedDate', async () => {
      const updateWithDate: UpdateBookDto = {
        publishedDate: '2024-01-01',
      };

      mockBookRepository.findOne.mockResolvedValueOnce(mockBook);
      mockBookRepository.update.mockResolvedValue({ affected: 1 });
      mockBookRepository.findOne.mockResolvedValueOnce(mockBook);

      await service.update(1, updateWithDate);

      expect(mockBookRepository.update).toHaveBeenCalledWith(1, {
        publishedDate: new Date('2024-01-01'),
      });
    });

    it('should validate new author when authorId is updated', async () => {
      const updateWithAuthor: UpdateBookDto = {
        authorId: 2,
      };

      const newAuthor = { ...mockAuthor, id: 2 };

      mockBookRepository.findOne.mockResolvedValueOnce(mockBook);
      mockAuthorRepository.findOne.mockResolvedValue(newAuthor);
      mockBookRepository.update.mockResolvedValue({ affected: 1 });
      mockBookRepository.findOne.mockResolvedValueOnce(mockBook);

      await service.update(1, updateWithAuthor);

      expect(mockAuthorRepository.findOne).toHaveBeenCalledWith({
        where: { id: 2 },
      });
      expect(mockBookRepository.update).toHaveBeenCalledWith(
        1,
        updateWithAuthor,
      );
    });

    it('should throw BadRequestException when new author does not exist', async () => {
      const updateWithAuthor: UpdateBookDto = {
        authorId: 999,
      };

      mockBookRepository.findOne.mockResolvedValueOnce(mockBook);
      mockAuthorRepository.findOne.mockResolvedValue(null);

      await expect(service.update(1, updateWithAuthor)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('should throw NotFoundException when updating non-existent book', async () => {
      mockBookRepository.findOne.mockResolvedValue(null);

      await expect(service.update(999, updateBookDto)).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('should remove a book successfully', async () => {
      mockBookRepository.findOne.mockResolvedValue(mockBook);
      mockBookRepository.remove.mockResolvedValue(mockBook);

      await service.remove(1);

      expect(mockBookRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['author'],
      });
      expect(mockBookRepository.remove).toHaveBeenCalledWith(mockBook);
    });

    it('should throw NotFoundException when removing non-existent book', async () => {
      mockBookRepository.findOne.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });
  });
});
