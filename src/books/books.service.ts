import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { CreateBookDto } from './dto/create-book.dto';
import { UpdateBookDto } from './dto/update-book.dto';
import { Book } from './entities/book.entity';
import { Author } from '../authors/entities/author.entity';

@Injectable()
export class BooksService {
  constructor(
    @InjectRepository(Book)
    private booksRepository: Repository<Book>,
    @InjectRepository(Author)
    private authorsRepository: Repository<Author>,
  ) {}

  async create(createBookDto: CreateBookDto): Promise<Book> {
    // Check if author exists
    const author = await this.authorsRepository.findOne({
      where: { id: createBookDto.authorId },
    });

    if (!author) {
      throw new BadRequestException(
        `Author with ID ${createBookDto.authorId} not found`,
      );
    }

    // Check if ISBN already exists
    const existingBook = await this.booksRepository.findOne({
      where: { isbn: createBookDto.isbn },
    });

    if (existingBook) {
      throw new ConflictException(
        `Book with ISBN ${createBookDto.isbn} already exists`,
      );
    }

    const bookData: any = {
      title: createBookDto.title,
      isbn: createBookDto.isbn,
      genre: createBookDto.genre,
      authorId: createBookDto.authorId,
    };

    if (createBookDto.publishedDate) {
      bookData.publishedDate = new Date(createBookDto.publishedDate);
    }

    try {
      const book = this.booksRepository.create(bookData);
      const savedBook = await this.booksRepository.save(book);
      const bookEntity = Array.isArray(savedBook) ? savedBook[0] : savedBook;

      return this.findOne(bookEntity.id);
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        throw new ConflictException(
          `Book with ISBN ${createBookDto.isbn} already exists`,
        );
      }
      throw error;
    }
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    title?: string,
    isbn?: string,
    authorId?: number,
  ): Promise<{ data: Book[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;
    const where: any = {};

    if (title) {
      where.title = Like(`%${title}%`);
    }
    if (isbn) {
      where.isbn = Like(`%${isbn}%`);
    }
    if (authorId) {
      where.authorId = authorId;
    }

    const [data, total] = await this.booksRepository.findAndCount({
      where,
      relations: ['author'],
      skip,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return { data, total, page, limit };
  }

  async findOne(id: number): Promise<Book> {
    const book = await this.booksRepository.findOne({
      where: { id },
      relations: ['author'],
    });

    if (!book) {
      throw new NotFoundException(`Book with ID ${id} not found`);
    }

    return book;
  }

  async update(id: number, updateBookDto: UpdateBookDto): Promise<Book> {
    const book = await this.findOne(id);

    // If authorId is being updated, check if the new author exists
    if (updateBookDto.authorId && updateBookDto.authorId !== book.authorId) {
      const author = await this.authorsRepository.findOne({
        where: { id: updateBookDto.authorId },
      });

      if (!author) {
        throw new BadRequestException(
          `Author with ID ${updateBookDto.authorId} not found`,
        );
      }
    }

    const updateData: any = { ...updateBookDto };

    if (updateBookDto.publishedDate) {
      updateData.publishedDate = new Date(updateBookDto.publishedDate);
    }

    await this.booksRepository.update(id, updateData);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const book = await this.findOne(id);
    await this.booksRepository.remove(book);
  }
}
