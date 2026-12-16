import { Suspense } from 'react';
import { EventDetailsView } from '@/components/public/event-details-view';
import { Skeleton } from '@/components/ui/feedback';

async function EventRouteContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EventDetailsView eventId={id} />;
}

export default function EventDetailsPage({ params }: PageProps<'/events/[id]'>) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl space-y-4 p-8">
          <Skeleton className="h-14" />
          <Skeleton className="h-48" />
        </div>
      }
    >
      <EventRouteContent params={params} />
    </Suspense>
  );
}
