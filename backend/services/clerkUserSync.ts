import User from '../modals/userModal.js';

/**
 * Resolve a Clerk identity to exactly one MongoDB user.
 * Email-based account linking is permitted only for a verified primary email.
 */
export async function syncClerkUser(clerkUser: any) {
  if (!clerkUser?.id) {
    throw new Error('Invalid Clerk user identity');
  }

  let mongoUser = await User.findOne({ clerkId: clerkUser.id });
  if (mongoUser) return mongoUser;

  const primaryEmail = clerkUser.emailAddresses?.find(
    (address: any) => address.id === clerkUser.primaryEmailAddressId
  );

  if (!primaryEmail || primaryEmail.verification?.status !== 'verified') {
    throw new Error('A verified primary email is required to provision a Bublizi account');
  }

  const email = String(primaryEmail.emailAddress).trim().toLowerCase();
  if (!email) throw new Error('Clerk primary email is empty');

  mongoUser = await User.findOne({ email });
  if (mongoUser) {
    if (mongoUser.clerkId && mongoUser.clerkId !== clerkUser.id) {
      throw new Error('This email is already linked to another Clerk account');
    }

    mongoUser.clerkId = clerkUser.id;
    if (!mongoUser.name) mongoUser.name = clerkUser.firstName || clerkUser.username || 'User';
    if (!mongoUser.avatar && clerkUser.imageUrl) mongoUser.avatar = clerkUser.imageUrl;
    return mongoUser.save();
  }

  try {
    return await User.create({
      clerkId: clerkUser.id,
      email,
      name: clerkUser.firstName || clerkUser.username || 'User',
      avatar: clerkUser.imageUrl || '',
    });
  } catch (error: any) {
    // Handle concurrent first-login requests without creating duplicate users.
    if (error?.code === 11000) {
      const racedUser = await User.findOne({
        $or: [{ clerkId: clerkUser.id }, { email }],
      });
      if (racedUser && (!racedUser.clerkId || racedUser.clerkId === clerkUser.id)) {
        racedUser.clerkId = clerkUser.id;
        return racedUser.save();
      }
    }
    throw error;
  }
}
