import { Hourglass } from 'lucide-react'
import { PageHeader } from '@/components/ui/misc'
import { Card, CardContent } from '@/components/ui/card'

/** Placeholder shown for modules that are planned but not built yet. */
export default function ComingSoon({ title, description, step }: { title: string; description: string; step: string }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <Card>
        <CardContent className="flex flex-col items-center py-20 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-accent-foreground"><Hourglass className="h-6 w-6" /></div>
          <h2 className="text-lg font-semibold">This module is on its way</h2>
          <p className="mt-1.5 max-w-md text-sm text-muted-foreground">
            The database tables for {title} already exist. The screens and APIs are scheduled for {step} of the build.
          </p>
        </CardContent>
      </Card>
    </>
  )
}
