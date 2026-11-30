import { getProductCards } from '@/lib/catalog/queries'
export async function GET(){
 try{const cards=(await getProductCards()).filter(card=>card.inStock&&card.imagePath).slice(0,12);return Response.json({cards},{headers:{'Cache-Control':'no-store'}})}catch{return Response.json({cards:[]},{status:503,headers:{'Cache-Control':'no-store'}})}
}
