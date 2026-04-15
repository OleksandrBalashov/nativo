import { cn } from '@/lib/utils';

interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className }: SkeletonProps) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn(
        'animate-pulse rounded-xl bg-[#f3f4f6]',
        className
      )}
    />
  );
}

// Category Card Skeleton
export function CategoryCardSkeleton() {
  return (
    <div className="rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 overflow-hidden shadow-card">
      <Skeleton className="w-full h-40" />
      <div className="p-4 text-center">
        <Skeleton className="h-5 w-24 mx-auto mb-2" />
        <Skeleton className="h-4 w-16 mx-auto" />
      </div>
    </div>
  );
}

// Provider Card Skeleton
export function ProviderCardSkeleton() {
  return (
    <div className="rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 p-6 shadow-card">
      <div className="flex gap-4">
        <Skeleton className="w-16 h-16 rounded-2xl flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1">
              <Skeleton className="h-5 w-32 mb-2" />
              <Skeleton className="h-4 w-24" />
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="flex gap-2 mt-3">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>
          <Skeleton className="h-4 w-full mt-3" />
          <Skeleton className="h-4 w-3/4 mt-1" />
        </div>
      </div>
      <div className="flex items-center justify-between mt-5 pt-5 border-t border-gray-200">
        <Skeleton className="h-7 w-24" />
        <Skeleton className="h-9 w-28 rounded-2xl" />
      </div>
    </div>
  );
}

// Request Card Skeleton
export function RequestCardSkeleton() {
  return (
    <div className="rounded-2xl bg-white/75 backdrop-blur-xl border border-white/65 shadow-card">
      <div className="h-1 bg-[#f3f4f6] rounded-t-2xl" />
      <div className="p-6">
        <div className="flex items-start justify-between gap-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-6 w-20 rounded-full" />
        </div>
        <div className="flex gap-2 mt-3">
          <Skeleton className="h-7 w-24 rounded-full" />
          <Skeleton className="h-7 w-20 rounded-full" />
        </div>
        <Skeleton className="h-4 w-full mt-3" />
        <Skeleton className="h-4 w-3/4 mt-1" />
        <div className="flex items-center justify-between mt-5 pt-5 border-t border-gray-200">
          <div className="flex gap-4">
            <Skeleton className="h-5 w-16" />
            <Skeleton className="h-5 w-20" />
          </div>
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-12 w-full mt-4 rounded-2xl" />
      </div>
    </div>
  );
}

// Avatar Skeleton
export function AvatarSkeleton({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const sizeClasses = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-16 h-16',
  };

  return <Skeleton className={`${sizeClasses[size]} rounded-2xl`} />;
}

// Message Skeleton
export function MessageSkeleton({ isOwn = false }: { isOwn?: boolean }) {
  return (
    <div className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
      <div className={`max-w-[70%] ${isOwn ? 'order-1' : ''}`}>
        <Skeleton className={`h-16 w-48 rounded-2xl ${isOwn ? 'rounded-br-md' : 'rounded-bl-md'}`} />
        <Skeleton className={`h-3 w-12 mt-1 ${isOwn ? 'ml-auto' : ''}`} />
      </div>
    </div>
  );
}

// Profile Skeleton
export function ProfileSkeleton() {
  return (
    <div className="bg-white/75 rounded-2xl border border-white/65 p-6 shadow-card">
      <div className="flex items-start gap-4">
        <Skeleton className="w-24 h-24 rounded-2xl" />
        <div className="flex-1">
          <Skeleton className="h-7 w-48 mb-2" />
          <Skeleton className="h-5 w-32 mb-4" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-24 rounded-full" />
            <Skeleton className="h-8 w-20 rounded-full" />
          </div>
        </div>
      </div>
      <div className="mt-6 pt-6 border-t border-gray-200 space-y-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
      </div>
    </div>
  );
}

// List Skeleton
export function ListSkeleton({ count = 3, type = 'provider' }: { count?: number; type?: 'provider' | 'request' | 'category' }) {
  const SkeletonComponent = {
    provider: ProviderCardSkeleton,
    request: RequestCardSkeleton,
    category: CategoryCardSkeleton,
  }[type];

  return (
    <div className={type === 'category' ? 'grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6' : 'grid md:grid-cols-2 gap-6'}>
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonComponent key={i} />
      ))}
    </div>
  );
}

// Conversation Item Skeleton
function ConversationItemSkeleton() {
  return (
    <div className="bg-white/75 rounded-2xl border border-white/65 p-5 shadow-card">
      <div className="flex items-center gap-4">
        <Skeleton className="w-12 h-12 rounded-2xl flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-2">
            <Skeleton className="h-5 w-32" />
            <Skeleton className="h-3 w-12" />
          </div>
          <Skeleton className="h-4 w-3/4" />
        </div>
      </div>
    </div>
  );
}

// Conversation List Skeleton (messages page)
export function ConversationListSkeleton() {
  return (
    <div className="min-h-full bg-white">
      <div className="max-w-4xl mx-auto px-4 py-6">
        <Skeleton className="h-9 w-56 mb-2" />
        <div className="flex gap-2 mt-4 mb-6">
          <Skeleton className="h-10 w-24 rounded-2xl" />
          <Skeleton className="h-10 w-20 rounded-2xl" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <ConversationItemSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Notification Item Skeleton
function NotificationItemSkeleton() {
  return (
    <div className="bg-white/75 rounded-2xl border border-white/65 p-4 shadow-card">
      <div className="flex items-start gap-3">
        <Skeleton className="w-8 h-8 rounded-xl flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-3 w-16 flex-shrink-0" />
          </div>
          <Skeleton className="h-4 w-full mt-1" />
          <Skeleton className="h-4 w-20 mt-3" />
        </div>
      </div>
    </div>
  );
}

// Notification List Skeleton
export function NotificationListSkeleton() {
  return (
    <div className="container py-8 max-w-2xl">
      <div className="flex items-center justify-between mb-6">
        <Skeleton className="h-9 w-48" />
        <Skeleton className="h-10 w-40 rounded-2xl" />
      </div>
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <NotificationItemSkeleton key={i} />
        ))}
      </div>
    </div>
  );
}

// My Request Item Skeleton
function MyRequestItemSkeleton() {
  return (
    <div className="bg-white/75 rounded-2xl border border-white/65 p-6 shadow-card">
      <div className="flex items-center gap-2 mb-3">
        <Skeleton className="h-6 w-20 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
      <Skeleton className="h-6 w-3/4 mb-2" />
      <Skeleton className="h-4 w-full" />
      <Skeleton className="h-4 w-2/3 mt-1" />
      <div className="flex items-center gap-4 mt-5 pt-5 border-t border-gray-200">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-28 ml-auto" />
      </div>
    </div>
  );
}

// My Requests List Skeleton
export function MyRequestListSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-4xl">
        <div className="flex items-center justify-between mb-6">
          <Skeleton className="h-9 w-40" />
          <Skeleton className="h-10 w-36 rounded-2xl" />
        </div>
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <MyRequestItemSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Profile Form Skeleton
export function ProfileFormSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-2xl">
        <div className="bg-white/75 rounded-2xl border border-white/65 p-6 mb-6 shadow-card">
          <div className="flex items-center gap-4 mb-6">
            <Skeleton className="w-20 h-20 rounded-2xl flex-shrink-0" />
            <div className="flex-1">
              <Skeleton className="h-7 w-48 mb-2" />
              <Skeleton className="h-5 w-32" />
            </div>
          </div>
          <div className="space-y-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i}>
                <Skeleton className="h-4 w-24 mb-2" />
                <Skeleton className="h-11 w-full rounded-2xl" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton className="h-12 w-full rounded-2xl" />
      </div>
    </div>
  );
}

// Request Detail Skeleton
export function RequestDetailSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-4xl">
        <div className="bg-white/75 rounded-2xl border border-white/65 p-6 mb-6 shadow-card">
          <div className="flex items-center gap-2 mb-3">
            <Skeleton className="h-7 w-24 rounded-full" />
            <Skeleton className="h-7 w-28 rounded-full" />
          </div>
          <Skeleton className="h-8 w-3/4 mb-3" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-full mt-1" />
          <Skeleton className="h-4 w-2/3 mt-1" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-gray-200">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i}>
                <Skeleton className="h-4 w-16 mb-1" />
                <Skeleton className="h-5 w-24" />
              </div>
            ))}
          </div>
        </div>
        <Skeleton className="h-7 w-32 mb-4" />
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="bg-white/75 rounded-2xl border border-white/65 p-5 shadow-card">
              <div className="flex items-center gap-3 mb-3">
                <Skeleton className="w-10 h-10 rounded-2xl" />
                <div>
                  <Skeleton className="h-5 w-32 mb-1" />
                  <Skeleton className="h-4 w-20" />
                </div>
              </div>
              <Skeleton className="h-4 w-full" />
              <Skeleton className="h-4 w-3/4 mt-1" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Booking Item Skeleton
function BookingItemSkeleton() {
  return (
    <div className="bg-white/75 rounded-2xl border border-white/65 p-5 shadow-card">
      <div className="flex items-center gap-3 mb-3">
        <Skeleton className="w-10 h-10 rounded-2xl" />
        <div className="flex-1">
          <Skeleton className="h-5 w-36 mb-1" />
          <Skeleton className="h-4 w-24" />
        </div>
        <Skeleton className="h-6 w-20 rounded-full" />
      </div>
      <Skeleton className="h-4 w-full mb-2" />
      <Skeleton className="h-4 w-2/3" />
      <div className="flex gap-2 mt-4">
        <Skeleton className="h-9 w-28 rounded-2xl" />
        <Skeleton className="h-9 w-28 rounded-2xl" />
      </div>
    </div>
  );
}

// Booking List Skeleton
export function BookingListSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-4xl">
        <Skeleton className="h-9 w-40 mb-4" />
        <div className="flex gap-2 mb-6 flex-wrap">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-9 w-24 rounded-2xl" />
          ))}
        </div>
        <div className="space-y-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <BookingItemSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

// Form Skeleton (generic for become-provider, request edit, provider edit)
export function FormSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-2xl">
        <Skeleton className="h-9 w-64 mb-2" />
        <Skeleton className="h-5 w-96 max-w-full mb-8" />
        <div className="bg-white/75 rounded-2xl border border-white/65 p-6 shadow-card">
          <div className="space-y-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i}>
                <Skeleton className="h-4 w-28 mb-2" />
                <Skeleton className={`h-11 w-full rounded-2xl ${i === 2 ? 'h-24' : ''}`} />
              </div>
            ))}
          </div>
          <Skeleton className="h-12 w-full rounded-2xl mt-6" />
        </div>
      </div>
    </div>
  );
}

// Admin Dashboard Skeleton
export function AdminDashboardSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-6xl">
        <Skeleton className="h-9 w-56 mb-2" />
        <Skeleton className="h-5 w-80 mb-8" />
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-8">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-white/75 rounded-2xl border border-white/65 p-5 text-center shadow-card">
              <Skeleton className="h-8 w-16 mx-auto mb-2" />
              <Skeleton className="h-4 w-20 mx-auto" />
            </div>
          ))}
        </div>
        <div className="grid md:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="bg-white/75 rounded-2xl border border-white/65 p-5 shadow-card">
              <Skeleton className="h-6 w-32 mb-2" />
              <Skeleton className="h-4 w-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Admin Table Skeleton (for users, categories, verifications, etc.)
export function AdminTableSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-6xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <Skeleton className="h-4 w-20 mb-2" />
            <Skeleton className="h-9 w-48" />
          </div>
          <Skeleton className="h-10 w-36 rounded-2xl" />
        </div>
        <div className="flex gap-2 mb-4">
          <Skeleton className="h-10 flex-1 max-w-sm rounded-2xl" />
          {Array.from({ length: 3 }).map((_, i) => (
            <Skeleton key={i} className="h-10 w-24 rounded-2xl hidden md:block" />
          ))}
        </div>
        <div className="bg-white/75 rounded-2xl border border-white/65 overflow-hidden shadow-card">
          <div className="hidden md:grid grid-cols-6 gap-4 p-4 border-b border-gray-200">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-4 w-20" />
            ))}
          </div>
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="grid md:grid-cols-6 gap-4 p-4 border-b border-gray-200 items-center">
              <div className="flex items-center gap-3 md:col-span-2">
                <Skeleton className="w-8 h-8 rounded-2xl flex-shrink-0" />
                <div>
                  <Skeleton className="h-4 w-28 mb-1" />
                  <Skeleton className="h-3 w-36" />
                </div>
              </div>
              <Skeleton className="h-4 w-20 hidden md:block" />
              <Skeleton className="h-6 w-16 rounded-full hidden md:block" />
              <Skeleton className="h-4 w-20 hidden md:block" />
              <Skeleton className="h-8 w-20 rounded-xl hidden md:block" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Analytics Skeleton
export function AnalyticsSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-6xl">
        <div className="flex items-center justify-between mb-6">
          <Skeleton className="h-9 w-40" />
          <div className="flex gap-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-20 rounded-2xl" />
            ))}
          </div>
        </div>
        <div className="bg-white/75 rounded-2xl border border-white/65 p-6 mb-6 shadow-card">
          <Skeleton className="h-6 w-40 mb-4" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
        <div className="grid md:grid-cols-2 gap-6">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="bg-white/75 rounded-2xl border border-white/65 p-6 shadow-card">
              <Skeleton className="h-6 w-40 mb-4" />
              <Skeleton className="h-48 w-full rounded-xl" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// Chat Loading Skeleton (for messages/[id] page)
export function ChatLoadingSkeleton() {
  return (
    <div className="flex-1 flex flex-col bg-white">
      <div className="flex-shrink-0 border-b border-gray-200 p-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <Skeleton className="w-8 h-8 rounded-2xl" />
          <Skeleton className="w-10 h-10 rounded-2xl" />
          <div>
            <Skeleton className="h-5 w-32 mb-1" />
            <Skeleton className="h-3 w-20" />
          </div>
        </div>
      </div>
      <div className="flex-1 p-4 space-y-4 max-w-4xl mx-auto w-full">
        <MessageSkeleton />
        <MessageSkeleton isOwn />
        <MessageSkeleton />
        <MessageSkeleton isOwn />
        <MessageSkeleton />
      </div>
    </div>
  );
}

// Category Detail Skeleton
export function CategoryDetailSkeleton() {
  return (
    <div className="min-h-full bg-white py-8">
      <div className="container max-w-6xl">
        <Skeleton className="h-4 w-48 mb-4" />
        <Skeleton className="h-10 w-64 mb-2" />
        <Skeleton className="h-5 w-96 max-w-full mb-8" />
        <Skeleton className="h-7 w-48 mb-4" />
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <ProviderCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}
