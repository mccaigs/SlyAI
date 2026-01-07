import Link from "next/link";

export default function PaymentSuccessPage() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center p-4 text-center">
            <h1 className="text-2xl font-bold text-green-600">Payment Successful!</h1>
            <p className="mt-2 text-muted-foreground">
                Thank you for your subscription. Your account has been upgraded.
            </p>
            <Link
                href="/chat"
                className="mt-6 rounded-full bg-primary px-6 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
                Go to Dashboard
            </Link>
        </div>
    );
}
