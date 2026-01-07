export default function IndexingPage() {
  return (
    <div className="flex flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-screen-xl">
        <h1 className="text-xl font-semibold text-foreground sm:text-2xl">File Indexing</h1>
        <p className="mt-1 text-sm text-muted-foreground sm:text-base">
          Manage file embeddings and search indexes for your documents.
        </p>
        <div className="mt-6 flex min-h-[300px] items-center justify-center rounded-2xl border border-border/40 bg-muted/20 sm:mt-8 sm:min-h-[400px]">
          <p className="px-4 text-center text-sm text-muted-foreground sm:text-base">File Indexing workspace will appear here</p>
        </div>
      </div>
    </div>
  );
}
