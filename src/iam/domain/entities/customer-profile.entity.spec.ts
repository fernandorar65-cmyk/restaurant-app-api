import { ValidationDomainError } from '../../../common/domain/domain-error.js';
import { CustomerProfile } from './customer-profile.entity.js';

describe('CustomerProfile', () => {
  it('starts empty and without marketing consent', () => {
    const profile = CustomerProfile.create({ userId: 'u1' });
    expect([
      profile.allergies,
      profile.birthDate,
      profile.marketingOptIn,
    ]).toEqual([null, null, false]);
  });

  it('changes only the given fields and clears with null', () => {
    const profile = CustomerProfile.create({
      userId: 'u1',
      allergies: 'Maní',
      dietaryPreferences: 'Vegana',
    });
    profile.update({ birthDate: '1994-05-21', marketingOptIn: true });
    expect(profile.allergies).toBe('Maní');
    profile.update({ allergies: null });
    expect([
      profile.allergies,
      profile.dietaryPreferences,
      profile.birthDate,
    ]).toEqual([null, 'Vegana', '1994-05-21']);
    expect(profile.marketingOptIn).toBe(true);
  });

  it('rejects a future or invalid birthday', () => {
    const profile = CustomerProfile.create({ userId: 'u1' });
    const today = new Date('2026-11-08T12:00:00Z');
    expect(() => profile.update({ birthDate: '2026-11-09' }, today)).toThrow(
      ValidationDomainError,
    );
    expect(() => profile.update({ birthDate: '2026-02-30' }, today)).toThrow(
      ValidationDomainError,
    );
    profile.update({ birthDate: '2026-11-08' }, today);
    expect(profile.birthDate).toBe('2026-11-08');
  });
});
