import React, { useState } from "react";
import {
  Award,
  Calendar,
  TrendingUp,
  Trophy,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Separator } from "./ui/separator";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "./ui/tooltip";
import { isExampleMode, filterExampleData } from "../utils/exampleMode";

interface SeasonBadge {
  season: string;
  rank: number;
  role: "buyer" | "seller";
  creditScore: number;
  transactions: number;
  badge: string;
}

interface ProfileHistoryProps {
  archivedBadges?: SeasonBadge[];
  currentSeason?: string;
  currentUser?: any;
}

const defaultArchivedBadges: SeasonBadge[] = [
  {
    season: "S1 2025 (Jan-Jun)",
    rank: 1,
    role: "buyer",
    creditScore: 98,
    transactions: 52,
    badge: "Top Buyer",
  },
  {
    season: "S2 2024 (Jul-Dec)",
    rank: 3,
    role: "seller",
    creditScore: 89,
    transactions: 34,
    badge: "Top Seller",
  },
  {
    season: "S1 2024 (Jan-Jun)",
    rank: 2,
    role: "buyer",
    creditScore: 94,
    transactions: 41,
    badge: "Top Buyer",
  },
];

export function ProfileHistory({
  archivedBadges = defaultArchivedBadges,
  currentSeason = "S2 2025 (Jul-Dec)",
  currentUser,
}: ProfileHistoryProps) {
  const [expanded, setExpanded] = useState(true);

  // Filter archived badges based on example mode
  const filteredBadges = filterExampleData(archivedBadges, currentUser);

  return (
    <Card className="overflow-hidden bg-white dark:bg-[var(--card)] border-gray-200 dark:border-[var(--border)] dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)] backdrop-blur-xl">
      <CardHeader className="bg-gradient-to-r from-primary/10 to-accent/10 dark:bg-[var(--card)] border-b border-gray-200 dark:border-[var(--border)] backdrop-blur-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-primary/20 dark:bg-green-900/40 flex items-center justify-center dark:border dark:border-green-700/30 dark:shadow-lg dark:shadow-green-900/30">
              <Trophy className="h-5 w-5 text-primary dark:text-green-400" />
            </div>
            <div>
              <CardTitle className="text-xl dark:text-white">
                Past Season Achievements
              </CardTitle>
              <p className="text-sm text-muted-foreground dark:text-gray-400 mt-0.5">
                Your performance history across previous seasons
              </p>
            </div>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setExpanded(!expanded)}
            className="hover:bg-primary/10 dark:hover:bg-green-900/30 dark:text-gray-300 dark:hover:text-white transition-colors"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-4 w-4 mr-1" />
                Collapse
              </>
            ) : (
              <>
                <ChevronDown className="h-4 w-4 mr-1" />
                Expand
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      {expanded && (
        <CardContent className="pt-6">
          {/* Current Season Info */}
          <div className="mb-6 p-4 rounded-xl bg-gradient-to-r from-primary/5 to-accent/5 dark:bg-[var(--card)] border-2 border-primary/20 dark:border-[var(--border)] backdrop-blur-sm">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="h-4 w-4 text-primary dark:text-green-400" />
              <span className="text-sm text-muted-foreground dark:text-gray-400">
                Current Season:
              </span>
              <Badge
                variant="default"
                className="bg-primary text-white dark:bg-green-700 dark:text-white"
              >
                {currentSeason}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground dark:text-gray-400">
              Rankings refresh every 6 months. Keep up your
              performance to earn new badges!
            </p>
          </div>

          {/* Season Badges List */}
          <div className="space-y-4">
            <div className="flex items-center gap-2 mb-3">
              <Award className="h-4 w-4 text-primary dark:text-green-400" />
              <h3 className="text-sm text-muted-foreground dark:text-gray-400">
                Archived Medals
              </h3>
            </div>

            {filteredBadges.length === 0 ? (
              <div className="text-center py-8">
                <Trophy className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  No archived badges yet. Keep trading to earn
                  your first medal!
                </p>
              </div>
            ) : (
              <div className="grid gap-4">
                {filteredBadges.map((badge, index) => (
                  <TooltipProvider key={index}>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div
                          className="p-5 rounded-[16px] bg-white dark:bg-[var(--card)] border border-gray-200/80 dark:border-[var(--border)] shadow-sm hover:shadow-md dark:shadow-[0_8px_32px_rgba(0,0,0,0.4)] transition-all duration-300 cursor-pointer animate-fade-in-slide backdrop-blur-xl"
                          style={{
                            animationDelay: `${index * 100}ms`,
                          }}
                        >
                          <div className="space-y-4">
                            {/* Header: Badge & Season */}
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1">
                                <Badge
                                  variant="secondary"
                                  className="text-xs px-2.5 py-1 bg-gray-100 dark:bg-[var(--card)] text-gray-700 dark:text-green-300 border-0 dark:border dark:border-[var(--border)]"
                                >
                                  {badge.badge}
                                </Badge>
                                <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">
                                  {badge.season}
                                </p>
                              </div>
                            </div>

                            {/* Stats Grid */}
                            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-gray-200/60 dark:border-green-900/20">
                              <div className="flex items-start gap-2.5">
                                <div className="mt-0.5">
                                  <TrendingUp className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                                </div>
                                <div>
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Credit Score
                                  </p>
                                  <p className="text-base font-medium text-gray-900 dark:text-white mt-0.5">
                                    {badge.creditScore}/100
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-start gap-2.5">
                                <div className="mt-0.5">
                                  <Award className="h-4 w-4 text-gray-500 dark:text-gray-400" />
                                </div>
                                <div>
                                  <p className="text-xs text-gray-500 dark:text-gray-400">
                                    Transactions
                                  </p>
                                  <p className="text-base font-medium text-gray-900 dark:text-white mt-0.5">
                                    {badge.transactions}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        <p className="text-xs">
                          This shows your achievement from{" "}
                          {badge.season}
                        </p>
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                ))}
              </div>
            )}
          </div>

          <Separator className="my-6 dark:bg-[var(--border)]" />

          {/* Info Footer */}
          <div className="p-3 rounded-lg bg-muted/50 dark:bg-[var(--card)] border border-border dark:border-[var(--border)] backdrop-blur-sm">
            <p className="text-xs text-muted-foreground dark:text-gray-400 text-center">
              💡 Badges are archived every 6 months during
              season resets. Your new rank will update within 24
              hours.
            </p>
          </div>
        </CardContent>
      )}
    </Card>
  );
}

// Animation for fade-in-slide effect
export const profileHistoryAnimationStyles = `
@keyframes fade-in-slide {
  0% {
    opacity: 0;
    transform: translateY(10px);
  }
  100% {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-fade-in-slide {
  animation: fade-in-slide 0.4s ease-out forwards;
  opacity: 0;
}
`;