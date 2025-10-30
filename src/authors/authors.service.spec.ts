import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { NotFoundException } from '@nestjs/common';
import { AuthorsService } from './authors.service';
import { Author } from './entities/author.entity';
import { CreateAuthorDto } from './dto/create-author.dto';
import { UpdateAuthorDto } from './dto/update-author.dto';

describe('AuthorsService', () => {
  let service: AuthorsService;
  let repository: Repository<Author>;

  const mockRepository = {
    create: jest.fn(),
    save: jest.fn(),
    findAndCount: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthorsService,
        {
          provide: getRepositoryToken(Author),
          useValue: mockRepository,
        },
      ],
    }).compile();

    service = module.get<AuthorsService>(AuthorsService);
    repository = module.get<Repository<Author>>(getRepositoryToken(Author));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create an author successfully', async () => {
      const createAuthorDto: CreateAuthorDto = {
        firstName: 'John',
        lastName: 'Doe',
        bio: 'A great author',
        birthDate: '1980-01-01',
      };

      mockRepository.create.mockReturnValue(mockAuthor);
      mockRepository.save.mockResolvedValue(mockAuthor);

      const result = await service.create(createAuthorDto);

      expect(mockRepository.create).toHaveBeenCalledWith({
        firstName: 'John',
        lastName: 'Doe',
        bio: 'A great author',
        birthDate: new Date('1980-01-01'),
      });
      expect(mockRepository.save).toHaveBeenCalledWith(mockAuthor);
      expect(result).toEqual(mockAuthor);
    });

    it('should create an author without optional fields', async () => {
      const createAuthorDto: CreateAuthorDto = {
        firstName: 'Jane',
        lastName: 'Smith',
      };

      const authorWithoutOptionals = {
        ...mockAuthor,
        bio: undefined,
        birthDate: undefined,
      };
      mockRepository.create.mockReturnValue(authorWithoutOptionals);
      mockRepository.save.mockResolvedValue(authorWithoutOptionals);

      const result = await service.create(createAuthorDto);

      expect(mockRepository.create).toHaveBeenCalledWith({
        firstName: 'Jane',
        lastName: 'Smith',
        bio: undefined,
      });
      expect(result).toEqual(authorWithoutOptionals);
    });
  });

  describe('findAll', () => {
    it('should return paginated authors', async () => {
      const authors = [mockAuthor];
      mockRepository.findAndCount.mockResolvedValue([authors, 1]);

      const result = await service.findAll(1, 10);

      expect(mockRepository.findAndCount).toHaveBeenCalledWith({
        where: {},
        skip: 0,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result).toEqual({
        data: authors,
        total: 1,
        page: 1,
        limit: 10,
      });
    });

    it('should filter authors by firstName', async () => {
      const authors = [mockAuthor];
      mockRepository.findAndCount.mockResolvedValue([authors, 1]);

      const result = await service.findAll(1, 10, 'John');

      expect(mockRepository.findAndCount).toHaveBeenCalledWith({
        where: { firstName: expect.objectContaining({}) },
        skip: 0,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result.data).toEqual(authors);
    });

    it('should filter authors by lastName', async () => {
      const authors = [mockAuthor];
      mockRepository.findAndCount.mockResolvedValue([authors, 1]);

      const result = await service.findAll(1, 10, undefined, 'Doe');

      expect(mockRepository.findAndCount).toHaveBeenCalledWith({
        where: { lastName: expect.objectContaining({}) },
        skip: 0,
        take: 10,
        order: { createdAt: 'DESC' },
      });
      expect(result.data).toEqual(authors);
    });
  });

  describe('findOne', () => {
    it('should return an author by id', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuthor);

      const result = await service.findOne(1);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['books'],
      });
      expect(result).toEqual(mockAuthor);
    });

    it('should throw NotFoundException when author not found', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.findOne(999)).rejects.toThrow(NotFoundException);
      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 999 },
        relations: ['books'],
      });
    });
  });

  describe('update', () => {
    it('should update an author successfully', async () => {
      const updateAuthorDto: UpdateAuthorDto = {
        bio: 'Updated bio',
      };

      const updatedAuthor = { ...mockAuthor, bio: 'Updated bio' };

      mockRepository.findOne.mockResolvedValueOnce(mockAuthor);
      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockRepository.findOne.mockResolvedValueOnce(updatedAuthor);

      const result = await service.update(1, updateAuthorDto);

      expect(mockRepository.update).toHaveBeenCalledWith(1, updateAuthorDto);
      expect(result).toEqual(updatedAuthor);
    });

    it('should update author with birthDate', async () => {
      const updateAuthorDto: UpdateAuthorDto = {
        birthDate: '1985-05-15',
      };

      mockRepository.findOne.mockResolvedValueOnce(mockAuthor);
      mockRepository.update.mockResolvedValue({ affected: 1 });
      mockRepository.findOne.mockResolvedValueOnce(mockAuthor);

      await service.update(1, updateAuthorDto);

      expect(mockRepository.update).toHaveBeenCalledWith(1, {
        birthDate: new Date('1985-05-15'),
      });
    });

    it('should throw NotFoundException when updating non-existent author', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.update(999, {})).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('should remove an author successfully', async () => {
      mockRepository.findOne.mockResolvedValue(mockAuthor);
      mockRepository.remove.mockResolvedValue(mockAuthor);

      await service.remove(1);

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['books'],
      });
      expect(mockRepository.remove).toHaveBeenCalledWith(mockAuthor);
    });

    it('should throw NotFoundException when removing non-existent author', async () => {
      mockRepository.findOne.mockResolvedValue(null);

      await expect(service.remove(999)).rejects.toThrow(NotFoundException);
    });

    it('should throw error when removing author with linked books (foreign key constraint)', async () => {
      const authorWithBooks = {
        ...mockAuthor,
        books: [{ id: 1, title: 'Test Book' }],
      };
      mockRepository.findOne.mockResolvedValue(authorWithBooks);

      // Mock foreign key constraint error
      const foreignKeyError = new Error('FOREIGN KEY constraint failed');
      foreignKeyError.name = 'QueryFailedError';
      mockRepository.remove.mockRejectedValue(foreignKeyError);

      await expect(service.remove(1)).rejects.toThrow(
        'FOREIGN KEY constraint failed',
      );

      expect(mockRepository.findOne).toHaveBeenCalledWith({
        where: { id: 1 },
        relations: ['books'],
      });
      expect(mockRepository.remove).toHaveBeenCalledWith(authorWithBooks);
    });
  });
});
