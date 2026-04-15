/**
 * @jest-environment node
 */

// Mock Supabase client
const mockUpload = jest.fn();
const mockGetPublicUrl = jest.fn();
const mockRemove = jest.fn();

const mockStorageFrom = jest.fn().mockReturnValue({
  upload: mockUpload,
  getPublicUrl: mockGetPublicUrl,
  remove: mockRemove,
});

jest.mock('@/lib/supabase/client', () => ({
  createClient: jest.fn(() => ({
    storage: {
      from: mockStorageFrom,
    },
  })),
}));

import { validateImage, uploadImage, uploadImages, deleteImage, getImageUrl } from '@/lib/storage';
import type { ImageBucket } from '@/lib/storage';

// Helper to create mock files
function createMockFile(name: string, size: number, type: string): File {
  const buffer = new ArrayBuffer(size);
  return new File([buffer], name, { type });
}

describe('validateImage', () => {
  it('accepts JPEG images', () => {
    const file = createMockFile('photo.jpg', 1024, 'image/jpeg');
    expect(validateImage(file)).toEqual({ valid: true });
  });

  it('accepts PNG images', () => {
    const file = createMockFile('photo.png', 1024, 'image/png');
    expect(validateImage(file)).toEqual({ valid: true });
  });

  it('accepts WebP images', () => {
    const file = createMockFile('photo.webp', 1024, 'image/webp');
    expect(validateImage(file)).toEqual({ valid: true });
  });

  it('accepts GIF images', () => {
    const file = createMockFile('animation.gif', 1024, 'image/gif');
    expect(validateImage(file)).toEqual({ valid: true });
  });

  it('rejects PDF files', () => {
    const file = createMockFile('document.pdf', 1024, 'application/pdf');
    const result = validateImage(file);
    expect(result.valid).toBe(false);
    expect(result.error).toBeDefined();
  });

  it('rejects SVG files', () => {
    const file = createMockFile('icon.svg', 1024, 'image/svg+xml');
    const result = validateImage(file);
    expect(result.valid).toBe(false);
  });

  it('rejects text files', () => {
    const file = createMockFile('readme.txt', 1024, 'text/plain');
    const result = validateImage(file);
    expect(result.valid).toBe(false);
  });

  it('accepts files under 5MB', () => {
    const file = createMockFile('photo.jpg', 4 * 1024 * 1024, 'image/jpeg');
    expect(validateImage(file)).toEqual({ valid: true });
  });

  it('accepts files at exactly 5MB', () => {
    const file = createMockFile('photo.jpg', 5 * 1024 * 1024, 'image/jpeg');
    expect(validateImage(file)).toEqual({ valid: true });
  });

  it('rejects files over 5MB', () => {
    const file = createMockFile('large.jpg', 6 * 1024 * 1024, 'image/jpeg');
    const result = validateImage(file);
    expect(result.valid).toBe(false);
    expect(result.error).toContain('5MB');
  });

  it('rejects very large files', () => {
    const file = createMockFile('huge.jpg', 50 * 1024 * 1024, 'image/jpeg');
    const result = validateImage(file);
    expect(result.valid).toBe(false);
  });

  it('returns error message in Ukrainian for invalid type', () => {
    const file = createMockFile('doc.pdf', 1024, 'application/pdf');
    const result = validateImage(file);
    expect(result.error).toContain('JPG');
    expect(result.error).toContain('PNG');
  });
});

describe('uploadImage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpload.mockResolvedValue({
      data: { path: 'user-123/1234567890-abc123.jpg' },
      error: null,
    });
    mockGetPublicUrl.mockReturnValue({
      data: { publicUrl: 'https://storage.example.com/avatars/user-123/1234567890-abc123.jpg' },
    });
  });

  it('uploads valid image to specified bucket', async () => {
    const file = createMockFile('photo.jpg', 1024, 'image/jpeg');
    const result = await uploadImage(file, 'avatars', 'user-123');

    expect(result.url).toContain('storage.example.com');
    expect(result.path).toContain('user-123');
    expect(result.error).toBeUndefined();
  });

  it('generates filename with userId prefix', async () => {
    const file = createMockFile('my-photo.jpg', 1024, 'image/jpeg');
    await uploadImage(file, 'portfolios', 'user-456');

    expect(mockUpload).toHaveBeenCalledWith(
      expect.stringMatching(/^user-456\//),
      expect.any(File),
      expect.any(Object)
    );
  });

  it('generates filename with timestamp', async () => {
    const file = createMockFile('photo.jpg', 1024, 'image/jpeg');
    const before = Date.now();
    await uploadImage(file, 'avatars', 'user-123');
    const after = Date.now();

    const uploadedFileName = mockUpload.mock.calls[0][0];
    const timestampMatch = uploadedFileName.match(/\/(\d+)-/);
    expect(timestampMatch).toBeTruthy();

    const timestamp = parseInt(timestampMatch[1]);
    expect(timestamp).toBeGreaterThanOrEqual(before);
    expect(timestamp).toBeLessThanOrEqual(after);
  });

  it('preserves file extension from original name', async () => {
    const file = createMockFile('photo.png', 1024, 'image/png');
    await uploadImage(file, 'avatars', 'user-123');

    const uploadedFileName = mockUpload.mock.calls[0][0];
    expect(uploadedFileName).toMatch(/\.png$/);
  });

  it('returns error for invalid file type', async () => {
    const file = createMockFile('doc.pdf', 1024, 'application/pdf');
    const result = await uploadImage(file, 'avatars', 'user-123');

    expect(result.url).toBe('');
    expect(result.path).toBe('');
    expect(result.error).toBeDefined();
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('returns error for oversized file', async () => {
    const file = createMockFile('large.jpg', 10 * 1024 * 1024, 'image/jpeg');
    const result = await uploadImage(file, 'avatars', 'user-123');

    expect(result.url).toBe('');
    expect(result.error).toBeDefined();
    expect(mockUpload).not.toHaveBeenCalled();
  });

  it('handles upload error from Supabase', async () => {
    mockUpload.mockResolvedValueOnce({
      data: null,
      error: { message: 'Storage quota exceeded' },
    });

    const file = createMockFile('photo.jpg', 1024, 'image/jpeg');
    const result = await uploadImage(file, 'avatars', 'user-123');

    expect(result.url).toBe('');
    expect(result.path).toBe('');
    expect(result.error).toBeDefined();
  });

  it('uploads to correct bucket', async () => {
    const file = createMockFile('photo.jpg', 1024, 'image/jpeg');
    await uploadImage(file, 'reviews', 'user-123');

    expect(mockStorageFrom).toHaveBeenCalledWith('reviews');
  });

  it('sets cacheControl and upsert options', async () => {
    const file = createMockFile('photo.jpg', 1024, 'image/jpeg');
    await uploadImage(file, 'avatars', 'user-123');

    expect(mockUpload).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(File),
      expect.objectContaining({
        cacheControl: '3600',
        upsert: false,
      })
    );
  });
});

describe('uploadImages', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUpload.mockResolvedValue({
      data: { path: 'user-123/file.jpg' },
      error: null,
    });
    mockGetPublicUrl.mockReturnValue({
      data: { publicUrl: 'https://storage.example.com/file.jpg' },
    });
  });

  it('uploads multiple files', async () => {
    const files = [
      createMockFile('photo1.jpg', 1024, 'image/jpeg'),
      createMockFile('photo2.jpg', 1024, 'image/jpeg'),
      createMockFile('photo3.jpg', 1024, 'image/jpeg'),
    ];

    const results = await uploadImages(files, 'portfolios', 'user-123');
    expect(results).toHaveLength(3);
  });

  it('limits to maxFiles parameter', async () => {
    const files = Array.from({ length: 10 }, (_, i) =>
      createMockFile(`photo${i}.jpg`, 1024, 'image/jpeg')
    );

    const results = await uploadImages(files, 'portfolios', 'user-123', 3);
    expect(results).toHaveLength(3);
  });

  it('defaults to 5 max files', async () => {
    const files = Array.from({ length: 10 }, (_, i) =>
      createMockFile(`photo${i}.jpg`, 1024, 'image/jpeg')
    );

    const results = await uploadImages(files, 'portfolios', 'user-123');
    expect(results).toHaveLength(5);
  });
});

describe('deleteImage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRemove.mockResolvedValue({ error: null });
  });

  it('deletes image from correct bucket', async () => {
    await deleteImage('user-123/photo.jpg', 'avatars');
    expect(mockStorageFrom).toHaveBeenCalledWith('avatars');
    expect(mockRemove).toHaveBeenCalledWith(['user-123/photo.jpg']);
  });

  it('returns success on successful deletion', async () => {
    const result = await deleteImage('user-123/photo.jpg', 'avatars');
    expect(result.success).toBe(true);
  });

  it('returns error on failed deletion', async () => {
    mockRemove.mockResolvedValueOnce({
      error: { message: 'File not found' },
    });

    const result = await deleteImage('nonexistent.jpg', 'avatars');
    expect(result.success).toBe(false);
    expect(result.error).toBeDefined();
  });
});

describe('getImageUrl', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetPublicUrl.mockReturnValue({
      data: { publicUrl: 'https://storage.example.com/avatars/user-123/photo.jpg' },
    });
  });

  it('returns public URL for the image path', () => {
    const url = getImageUrl('user-123/photo.jpg', 'avatars');
    expect(url).toBe('https://storage.example.com/avatars/user-123/photo.jpg');
  });

  it('uses correct bucket for URL generation', () => {
    getImageUrl('path/to/file.jpg', 'portfolios');
    expect(mockStorageFrom).toHaveBeenCalledWith('portfolios');
  });
});
