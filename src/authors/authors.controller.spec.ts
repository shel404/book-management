import { Test, TestingModule } from '@nestjs/testing';
import { AuthorsController } from './authors.controller';
import { AuthorsService } from './authors.service';

describe('AuthorsController', () => {
  let controller: AuthorsController;
  let service: AuthorsService;

  const mockAuthorsService = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthorsController],
      providers: [
        {
          provide: AuthorsService,
          useValue: mockAuthorsService,
        },
      ],
    }).compile();

    controller = module.get<AuthorsController>(AuthorsController);
    service = module.get<AuthorsService>(AuthorsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('create', () => {
    it('should create an author', async () => {
      const createAuthorDto = {
        firstName: 'John',
        lastName: 'Doe',
        bio: 'A great author',
      };
      const expectedResult = { id: 1, ...createAuthorDto };

      mockAuthorsService.create.mockResolvedValue(expectedResult);

      const result = await controller.create(createAuthorDto);

      expect(service.create).toHaveBeenCalledWith(createAuthorDto);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('findAll', () => {
    it('should return paginated authors', async () => {
      const searchDto = { page: '1', limit: '10' };
      const expectedResult = {
        data: [],
        total: 0,
        page: 1,
        limit: 10,
      };

      mockAuthorsService.findAll.mockResolvedValue(expectedResult);

      const result = await controller.findAll(searchDto);

      expect(service.findAll).toHaveBeenCalledWith(1, 10, undefined, undefined);
      expect(result).toEqual(expectedResult);
    });

    it('should handle search parameters', async () => {
      const searchDto = {
        page: '1',
        limit: '5',
        firstName: 'John',
        lastName: 'Doe',
      };

      await controller.findAll(searchDto);

      expect(service.findAll).toHaveBeenCalledWith(1, 5, 'John', 'Doe');
    });
  });

  describe('findOne', () => {
    it('should return an author by id', async () => {
      const expectedResult = { id: 1, firstName: 'John', lastName: 'Doe' };

      mockAuthorsService.findOne.mockResolvedValue(expectedResult);

      const result = await controller.findOne(1);

      expect(service.findOne).toHaveBeenCalledWith(1);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('update', () => {
    it('should update an author', async () => {
      const updateDto = { bio: 'Updated bio' };
      const expectedResult = { id: 1, bio: 'Updated bio' };

      mockAuthorsService.update.mockResolvedValue(expectedResult);

      const result = await controller.update(1, updateDto);

      expect(service.update).toHaveBeenCalledWith(1, updateDto);
      expect(result).toEqual(expectedResult);
    });
  });

  describe('remove', () => {
    it('should remove an author', async () => {
      mockAuthorsService.remove.mockResolvedValue(undefined);

      const result = await controller.remove(1);

      expect(service.remove).toHaveBeenCalledWith(1);
      expect(result).toBeUndefined();
    });
  });
});
