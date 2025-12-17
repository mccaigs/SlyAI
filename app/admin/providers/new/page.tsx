import { ProviderForm } from "./provider-form";

export default function NewProviderPage() {
    return (
        <div className="p-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Add New Provider</h1>
                <p className="text-muted-foreground">Configure a new AI provider for the platform</p>
            </div>

            <ProviderForm />
        </div>
    );
}
