import { PlanForm } from "../[id]/plan-form";

export default function NewPlanPage() {
    return (
        <div className="p-8 space-y-8">
            <div className="mb-8">
                <h1 className="text-2xl font-bold">Create New Plan</h1>
                <p className="text-muted-foreground">Add a new subscription plan with multi-currency pricing</p>
            </div>

            <PlanForm mode="create" />
        </div>
    );
}
