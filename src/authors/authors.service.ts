import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, Like } from 'typeorm';
import { CreateAuthorDto } from './dto/create-author.dto';
import { UpdateAuthorDto } from './dto/update-author.dto';
import { Author } from './entities/author.entity';

@Injectable()
export class AuthorsService {
  constructor(
    @InjectRepository(Author)
    private authorsRepository: Repository<Author>,
  ) {}

  async create(createAuthorDto: CreateAuthorDto): Promise<Author> {
    const authorData: any = {
      firstName: createAuthorDto.firstName,
      lastName: createAuthorDto.lastName,
      bio: createAuthorDto.bio,
    };

    if (createAuthorDto.birthDate) {
      authorData.birthDate = new Date(createAuthorDto.birthDate);
    }

    const author = this.authorsRepository.create(authorData);
    const savedAuthor = await this.authorsRepository.save(author);
    // When saving a single entity, save returns that entity
    return Array.isArray(savedAuthor) ? savedAuthor[0] : savedAuthor;
  }

  async findAll(
    page: number = 1,
    limit: number = 10,
    firstName?: string,
    lastName?: string,
  ): Promise<{ data: Author[]; total: number; page: number; limit: number }> {
    const skip = (page - 1) * limit;
    const where: any = {};

    if (firstName) {
      where.firstName = Like(`%${firstName}%`);
    }
    if (lastName) {
      where.lastName = Like(`%${lastName}%`);
    }

    const [data, total] = await this.authorsRepository.findAndCount({
      where,
      skip,
      take: limit,
      order: { createdAt: 'DESC' },
    });

    return { data, total, page, limit };
  }

  async findOne(id: number): Promise<Author> {
    const author = await this.authorsRepository.findOne({
      where: { id },
      relations: ['books'],
    });

    if (!author) {
      throw new NotFoundException(`Author with ID ${id} not found`);
    }

    return author;
  }

  async update(id: number, updateAuthorDto: UpdateAuthorDto): Promise<Author> {
    const author = await this.findOne(id);

    const updateData: any = { ...updateAuthorDto };

    if (updateAuthorDto.birthDate) {
      updateData.birthDate = new Date(updateAuthorDto.birthDate);
    }

    await this.authorsRepository.update(id, updateData);
    return this.findOne(id);
  }

  async remove(id: number): Promise<void> {
    const author = await this.findOne(id);
    await this.authorsRepository.remove(author);
  }
}
