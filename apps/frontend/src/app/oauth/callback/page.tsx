import { Suspense } from "react";
import OAuthCallbackClient from "./OAuthCallbackClient";

export default function OAuthCallbackPage() {
    return (
        <Suspense fallback={<div className="p-6 text-sm text-gray-500">로그인 처리 중입니다...</div>}>
            <OAuthCallbackClient />
        </Suspense>
    );
}

