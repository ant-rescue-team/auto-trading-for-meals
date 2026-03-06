"use client";

import { setAccessToken } from "@/lib/authToken";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";

export default function OAuthCallbackClient() {
    const router = useRouter();
    const searchParams = useSearchParams();

    useEffect(() => {
        const accessToken = searchParams.get("accessToken");
        if (!accessToken) {
            router.replace("/");
            return;
        }

        setAccessToken(accessToken);
        router.replace("/market-data");
    }, [router, searchParams]);

    return <div className="p-6 text-sm text-gray-500">로그인 처리 중입니다...</div>;
}

