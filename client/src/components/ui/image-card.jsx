import { cn } from "@/lib/utils"

export default function ImageCard({
  imageUrl,
  caption,
  className
}) {
  return (
    <figure
      className={cn(
        "w-[250px] overflow-hidden rounded-base border-2 border-border bg-background font-base shadow-shadow",
        className,
      )}
    >
      <img className="w-full aspect-4/3" src={imageUrl} alt="image" />
      <figcaption className="border-t-2 text-foreground border-border p-4">
        {caption}
      </figcaption>
    </figure>
  )
}
