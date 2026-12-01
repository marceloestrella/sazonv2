import { ForbiddenException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService.register', () => {
  const previousSignup = process.env.ALLOW_PUBLIC_SIGNUP;
  afterEach(() => {
    if (previousSignup === undefined) delete process.env.ALLOW_PUBLIC_SIGNUP;
    else process.env.ALLOW_PUBLIC_SIGNUP = previousSignup;
    jest.restoreAllMocks();
  });

  function createService(hasRestaurant: boolean) {
    const user = {
      id: 'user-1', restaurantId: 'restaurant-1', name: 'Owner', roleId: 'role-1',
      role: { name: 'OWNER', permissions: [] },
    };
    const tx = {
      $executeRaw: jest.fn(),
      restaurant: {
        findFirst: jest.fn().mockResolvedValue(hasRestaurant ? { id: 'existing' } : null),
        create: jest.fn().mockResolvedValue({ id: 'restaurant-1' }),
      },
      branch: { create: jest.fn().mockResolvedValue({ id: 'branch-1' }) },
      role: { create: jest.fn().mockImplementation(({ data }) => ({ id: data.name, name: data.name })) },
      rolePermission: { createMany: jest.fn() },
      user: { create: jest.fn().mockResolvedValue(user) },
      userBranch: { create: jest.fn() },
    };
    const prisma = {
      restaurant: { findFirst: jest.fn().mockResolvedValue(hasRestaurant ? { id: 'existing' } : null) },
      user: { findFirst: jest.fn().mockResolvedValue(null) },
      permission: { upsert: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
      $transaction: jest.fn((callback: (client: typeof tx) => unknown) => callback(tx)),
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('token') };
    const twoFactor = {};
    return { service: new AuthService(prisma as never, jwt as never, twoFactor as never), prisma, tx };
  }

  const registration = {
    restaurantName: 'Cafe', branchName: 'Main', ownerName: 'Owner',
    email: 'owner@example.com', password: 'password123',
  };

  it('rejects registration when a restaurant already exists', async () => {
    delete process.env.ALLOW_PUBLIC_SIGNUP;
    const { service } = createService(true);
    await expect(service.register(registration)).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows first-run registration when no restaurant exists', async () => {
    delete process.env.ALLOW_PUBLIC_SIGNUP;
    const { service, tx } = createService(false);
    await expect(service.register(registration)).resolves.toMatchObject({ token: 'token' });
    expect(tx.$executeRaw).toHaveBeenCalled();
  });

  it('allows registration when public signup is enabled', async () => {
    process.env.ALLOW_PUBLIC_SIGNUP = 'true';
    const { service, tx } = createService(true);
    await expect(service.register(registration)).resolves.toMatchObject({ token: 'token' });
    expect(tx.$executeRaw).not.toHaveBeenCalled();
  });
});
