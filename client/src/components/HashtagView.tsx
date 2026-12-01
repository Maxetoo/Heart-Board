import React, { useState } from 'react';
import { 
  ChevronLeft, 
  Hash, 
  Share2
} from 'lucide-react';
import { PostCard } from './PostCard';
import { RegisteredUser, PostVisibility } from '../types';
import { ShareProfileModal } from './ShareProfileModal';
import { CanvasReadOnlyCard } from './CreateAppreciationModal';
import { SkeletonBlock } from './SmartImage';
import { formatCount, plural } from '../lib/format';

export interface HashtagViewProps {
  hashtag: string; // e.g. "#ronaldo" or "ronaldo"
  posts: any[];
  onBack: () => void;
  onCreateBoard: (hashtag: string) => void;
  /** The list the post was picked from, which the board view pages through. */
  onPostClick?: (post: any, list?: any[]) => void;
  onSelectUser?: (user: RegisteredUser) => void;
  /**
   * Totals for the whole tag, from GET /board/hashtag/:tag. Null until they
   * arrive, or if that request failed — the view then counts what it has.
   */
  stats?: { boards: number; messages: number; curators?: number } | null;
  /** The tag's boards are still loading: show skeletons, not the empty state. */
  loading?: boolean;
}

export const HashtagView: React.FC<HashtagViewProps> = ({
  hashtag,
  posts = [],
  onBack,
  onCreateBoard,
  onPostClick,
  stats = null,
  loading = false,
}) => {
  const [searchQuery] = useState('');
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);

  // Format clean hashtag string
  const cleanHashtag = hashtag.trim().startsWith('#') ? hashtag.trim() : `#${hashtag.trim()}`;
  const rawTag = cleanHashtag.replace('#', '').toLowerCase();

  // Filter posts that belong to this hashtag
  const matchingPosts = posts.filter(post => {
    // Check privacy
    if (post.visibility === PostVisibility.PRIVATE) {
      if (!post.isCreatedByUser && (!Array.isArray(post.recipients) || !post.recipients.some((r: string) => r === '@you' || r.toLowerCase().includes('you')))) {
        return false;
      }
    }

    // Check hashtags array
    if (Array.isArray(post.hashtags)) {
      if (post.hashtags.some((h: string) => h.toLowerCase().replace('#', '') === rawTag)) {
        return true;
      }
    }
    // Check recipients array
    if (Array.isArray(post.recipients)) {
      if (post.recipients.some((r: string) => r.toLowerCase().replace('#', '').replace('@', '') === rawTag)) {
        return true;
      }
    }
    // No targetId check: it holds the board's slug, so matching it against a
    // tag only ever produced false positives (a board slugged '#birthday' is
    // not a board tagged #birthday). The recipients and hashtags checks above
    // are where a real tag lives.
    // Check content or caption
    const textToSearch = `${post.content || ''} ${post.caption || ''}`.toLowerCase();
    if (textToSearch.includes(`#${rawTag}`) || textToSearch.includes(rawTag)) {
      return true;
    }
    return false;
  });

  // Filter matching posts by search query if user types in search
  const filteredPosts = searchQuery.trim() 
    ? matchingPosts.filter(p => p.content?.toLowerCase().includes(searchQuery.toLowerCase()) || p.authorName?.toLowerCase().includes(searchQuery.toLowerCase()))
    : matchingPosts;

  const handleShareHashtag = () => {
    setIsShareModalOpen(true);
  };

  // Real counts for this tag. These were mock text — "1.2M Board | 800k
  // Message" — shown whatever the tag held, including a tag with one board.
  //
  // The server's totals cover the whole tag. Until they arrive, or if that
  // request failed and the view is filtering the feed instead, count what is
  // actually on screen — which is at least never invented.
  const boardCount = stats?.boards ?? matchingPosts.length;
  const messageCount =
    stats?.messages ??
    matchingPosts.reduce((sum, p) => sum + (Number(p.messageCount) || 0), 0);
  const curatorCount = stats?.curators ?? 0;
  const boardsDisplay = `${formatCount(boardCount)} ${plural(boardCount, 'Board')}`;
  const messagesDisplay = `${formatCount(messageCount)} ${plural(messageCount, 'Message')}`;
  const curatorsDisplay = `${formatCount(curatorCount)} ${plural(curatorCount, 'Curator')}`;

  // The tag's newest board with something to show — its face fills the
  // hashtag circle (and the share card) in place of a bare '#'.
  const latestPost = [...matchingPosts]
    .filter((p) => p.canvasElements?.length || p.content || p.imageUrl || p.mediaUrl)
    .sort((a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime())[0];

  return (
    <div className="min-h-screen bg-white text-[#1A1B25] pt-4 pb-28 px-4 sm:px-6 md:px-8 max-w-7xl mx-auto font-sans antialiased select-none">
      
      {/* 1. Header Navigation: Back button & Share action */}
      <div className="flex items-center justify-between mb-6 sm:mb-8">
        <button 
          aria-label="Go Back"
          onClick={onBack}
          className="w-10 h-10 rounded-full bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-[#1A1B25] transition-all cursor-pointer shadow-2xs active:scale-95"
        >
          <ChevronLeft className="w-6 h-6 stroke-[2.5]" />
        </button>

        <div className="flex items-center gap-2">
          <button 
            aria-label="Share Hashtag Community"
            onClick={handleShareHashtag}
            className="w-10 h-10 rounded-full bg-gray-50 hover:bg-gray-100 flex items-center justify-center text-[#353849] transition-all cursor-pointer shadow-2xs active:scale-95"
          >
            <Share2 className="w-4 h-4 stroke-[2.5]" />
          </button>
        </div>
      </div>

      {/* 2. Grid Container for Hashtag Card + Message Boards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-6 lg:gap-8 items-stretch">
        
        {/* SLOT 1: Specialized Hashtag Hero Card (Matching reference image) */}
        <div className="w-full bg-white rounded-[2.5rem] px-6 py-12 sm:p-8 border border-gray-100 shadow-2xs hover:shadow-md transition-all flex flex-col items-center justify-center text-center sm:aspect-[380/474] relative overflow-hidden group">
          
          {/* Subtle background glow */}
          <div className="absolute inset-0 bg-gradient-to-b from-rose-50/30 to-transparent pointer-events-none" />

          {/* Hashtag Avatar Circle: the newest board, its bottom clipped by
              the circle; '#' while the tag has none. */}
          <div className="w-44 h-44 sm:w-32 sm:h-32 rounded-full bg-[#FAF0EC] flex items-center justify-center shrink-0 mb-5 sm:mb-4 relative overflow-hidden group-hover:scale-105 transition-transform">
            {loading ? (
              <SkeletonBlock className="w-full h-full" rounded="rounded-full" />
            ) : latestPost ? (
              <div className="absolute left-1/2 top-[22%] w-[58%] aspect-[254/350] -translate-x-1/2 pointer-events-none">
                <CanvasReadOnlyCard
                  canvasElements={latestPost.canvasElements || []}
                  content={latestPost.content || latestPost.caption}
                  uploadedImage={latestPost.imageUrl || latestPost.mediaUrl}
                  authorName={latestPost.authorName}
                  activeType={latestPost.type === 'audio' ? 'audio' : 'text'}
                  showMetadata={false}
                />
              </div>
            ) : (
              <Hash className="w-12 h-12 stroke-[2.5] text-[#FE6349]" />
            )}
          </div>

          {/* Hashtag Title */}
          <h1 className="shrink-0 text-xl sm:text-3xl font-extrabold text-[#1A1B25] tracking-tight mb-4 sm:mb-3 truncate max-w-full px-1">
            {cleanHashtag}
          </h1>

          {/* Add Message CTA Button */}
          <button
            onClick={() => onCreateBoard(cleanHashtag)}
            className="bg-[#FE6349] hover:bg-[#e05238] active:scale-95 shrink-0 text-white text-base font-extrabold px-7 py-3 rounded-full shadow-md hover:shadow-lg transition-all cursor-pointer mb-5 flex items-center gap-1.5"
          >
            <span>Add Message</span>
          </button>

          {/* Sub-stats label */}
          <p className="shrink-0 text-sm font-semibold text-[#808897] tracking-tight truncate max-w-full">
            {loading ? (
              <SkeletonBlock className="inline-block h-4 w-52 align-middle" rounded="rounded-full" />
            ) : (
              <>{boardsDisplay} &nbsp;|&nbsp; {messagesDisplay} &nbsp;|&nbsp; {curatorsDisplay}</>
            )}
          </p>
        </div>

        {/* SLOT 2..N: Message Boards in Platform Visual Style */}
        {loading && Array.from({ length: 3 }).map((_, i) => (
          <SkeletonBlock key={`skeleton-${i}`} className="w-full aspect-[380/474]" rounded="rounded-[2.5rem]" />
        ))}

        {!loading && filteredPosts.map((post) => (
          <div key={post.id} className="h-full">
            <PostCard 
              post={post} 
              onClick={() => onPostClick && onPostClick(post, filteredPosts)} 
            />
          </div>
        ))}
      </div>

      {/* Empty State if no filtered posts */}
      {!loading && filteredPosts.length === 0 && (
        <div className="mt-12 text-center py-16 px-6 bg-[#FAF0EC] rounded-[2.5rem] border border-dashed border-rose-200/70 max-w-2xl mx-auto">
          <div className="w-16 h-16 rounded-full bg-white text-[#FE6349] flex items-center justify-center mx-auto mb-4">
            <Hash className="w-8 h-8" />
          </div>
          <h3 className="text-xl font-bold text-[#1A1B25] mb-2">
            Be the first to create a board for {cleanHashtag}!
          </h3>
          <p className="text-sm text-[#808897] max-w-md mx-auto mb-6">
            Start a public community message board under {cleanHashtag} to share appreciation, tributes, or warm wishes.
          </p>
          <button
            onClick={() => onCreateBoard(cleanHashtag)}
            className="bg-[#FE6349] hover:bg-[#e05238] text-white font-bold text-sm px-6 py-3 rounded-full shadow-md transition-all cursor-pointer inline-flex items-center gap-2"
          >
            <span>Add Message to {cleanHashtag}</span>
          </button>
        </div>
      )}

      {/* Share Hashtag Community Board Modal */}
      <ShareProfileModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        shareData={{
          type: 'board',
          boardTitle: cleanHashtag,
          boardTheme: latestPost?.theme || '#FAF0EC',
          // The tag's newest board as the card art, like the hashtag circle.
          boardCanvasElements: latestPost?.canvasElements,
          boardContent: latestPost?.content || latestPost?.caption,
          boardImage: latestPost?.imageUrl || latestPost?.mediaUrl,
          subtitle: `${boardsDisplay} · ${messagesDisplay} · ${curatorsDisplay}`,
          // ShareProfileModal only builds profile and board links, so a hashtag
          // has to supply its own. It was /#tag-<tag>, a prototype HashRouter
          // link that resolves to nothing under BrowserRouter.
          url: `${window.location.origin}/hashtag/${encodeURIComponent(rawTag)}`
        }}
      />
    </div>
  );
};
