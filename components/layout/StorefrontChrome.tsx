'use client'
import { usePathname, useRouter } from 'next/navigation'
import type { ReactNode } from 'react'
import { useLiveRefresh } from '@/lib/use-live-refresh'
import type { StoreTheme } from '@/lib/sections/schema'
export function StorefrontChrome({children,header,footer,analytics,theme}:{children:ReactNode;header:ReactNode;footer:ReactNode;analytics:ReactNode;theme:StoreTheme}){
 const path=usePathname()
 const router=useRouter()
 const admin=path==='/admin'||path.startsWith('/admin/')
 useLiveRefresh(()=>router.refresh(),!admin)
 if(admin)return children
 return <div className="storefront-theme" data-store-theme={theme}>{header}<main>{children}</main>{footer}{analytics}</div>
}
