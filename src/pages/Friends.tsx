import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useFriends, Friend, StreakDuel } from '@/hooks/useFriends';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Skeleton } from '@/components/ui/skeleton';
import { 
  Users, UserPlus, UserMinus, Swords, Trophy, 
  Mail, Search, Flame, Clock, CheckCircle, XCircle,
  Eye, Crown, Shield, Zap
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';

const RANK_COLORS: Record<string, string> = {
  'E-Rank': 'text-slate-400',
  'D-Rank': 'text-emerald-400',
  'C-Rank': 'text-blue-400',
  'B-Rank': 'text-violet-400',
  'A-Rank': 'text-amber-400',
  'S-Rank': 'text-red-400',
};

const Friends = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const {
    friends,
    friendRequests,
    sentRequests,
    streakDuels,
    loading,
    sendFriendRequest,
    acceptFriendRequest,
    declineFriendRequest,
    removeFriend,
    challengeToStreakDuel,
    respondToStreakDuel,
  } = useFriends();

  const [activeTab, setActiveTab] = useState('friends');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [searching, setSearching] = useState(false);
  const [selectedFriend, setSelectedFriend] = useState<Friend | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);

  const searchHunters = async () => {
    if (!searchQuery.trim() || searchQuery.length < 2) {
      toast({ title: "Enter at least 2 characters" });
      return;
    }

    setSearching(true);
    try {
      const { data: profiles } = await supabase
        .from('profiles')
        .select('user_id, hunter_name, avatar, is_public')
        .ilike('hunter_name', `%${searchQuery}%`)
        .eq('is_public', true)
        .neq('user_id', user?.id)
        .limit(10);

      setSearchResults(profiles || []);
    } catch (error: any) {
      console.error('Search error:', error);
    } finally {
      setSearching(false);
    }
  };

  const getDuelStatus = (duel: StreakDuel) => {
    const now = new Date();
    const ends = new Date(duel.ends_at);
    
    if (duel.status === 'pending') return 'pending';
    if (duel.status === 'declined') return 'declined';
    if (duel.status === 'completed' || now > ends) return 'completed';
    return 'active';
  };

  const getDuelWinner = (duel: StreakDuel) => {
    if (duel.winner_id) {
      return duel.winner_id === duel.challenger_id 
        ? duel.challenger_name 
        : duel.challenged_name;
    }
    if (duel.challenger_streak > duel.challenged_streak) return duel.challenger_name;
    if (duel.challenged_streak > duel.challenger_streak) return duel.challenged_name;
    return 'Draw';
  };

  if (!user) {
    return (
      <main className="md:pl-[70px] pt-16 pb-8 px-4 min-h-screen">
        <div className="max-w-4xl mx-auto">
          <Card className="border-primary/30 bg-card/50 backdrop-blur-sm">
            <CardContent className="py-16 text-center">
              <Users className="h-16 w-16 mx-auto mb-4 text-primary opacity-50" />
              <h2 className="text-2xl font-orbitron font-bold mb-2">Find Your Allies</h2>
              <p className="text-muted-foreground mb-6">
                Sign in to add friends and challenge them to streak duels!
              </p>
              <Button onClick={() => navigate('/auth')} className="bg-primary hover:bg-primary/90">
                Sign In to Continue
              </Button>
            </CardContent>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="md:pl-[70px] pt-16 pb-8 px-4 min-h-screen">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="relative text-center space-y-4 py-6">
          <div className="absolute inset-0 bg-gradient-to-b from-cyan-500/10 via-transparent to-transparent rounded-3xl blur-2xl" />
          
          <div className="relative flex items-center justify-center gap-4">
            <Users className="h-10 w-10 text-cyan-400 animate-pulse" />
            <h1 className="text-4xl md:text-5xl font-bold font-orbitron tracking-wider">
              <span className="bg-gradient-to-r from-cyan-400 via-primary to-cyan-400 bg-clip-text text-transparent">
                HUNTERS
              </span>
            </h1>
            <Users className="h-10 w-10 text-cyan-400 animate-pulse" />
          </div>
          
          <p className="text-muted-foreground font-rajdhani text-lg">
            Connect with fellow hunters and test your streaks
          </p>
        </div>

        {/* Friend Requests Banner */}
        {friendRequests.length > 0 && (
          <Card className="border-2 border-cyan-500/50 bg-cyan-500/10">
            <CardContent className="py-4">
              <div className="flex items-center gap-3 mb-3">
                <Mail className="h-5 w-5 text-cyan-400" />
                <span className="font-semibold text-cyan-400">
                  {friendRequests.length} pending friend request{friendRequests.length > 1 ? 's' : ''}!
                </span>
              </div>
              <div className="space-y-2">
                {friendRequests.map((req) => (
                  <div key={req.id} className="flex items-center justify-between bg-background/30 rounded-lg p-3">
                    <div className="flex items-center gap-3">
                      <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                        <span className="font-bold">{req.requester_name.charAt(0)}</span>
                      </div>
                      <span className="font-medium">{req.requester_name}</span>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        onClick={() => acceptFriendRequest(req.id)}
                        className="bg-green-600 hover:bg-green-700"
                      >
                        <CheckCircle className="h-4 w-4 mr-1" />
                        Accept
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => declineFriendRequest(req.id)}
                      >
                        <XCircle className="h-4 w-4 mr-1" />
                        Decline
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3 bg-card/50 border border-border/50 p-1">
            <TabsTrigger value="friends" className="flex items-center gap-2 data-[state=active]:bg-primary/20">
              <Users className="h-4 w-4" />
              <span className="hidden sm:inline">Friends</span>
              {friends.length > 0 && (
                <Badge variant="secondary" className="ml-1">{friends.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="search" className="flex items-center gap-2 data-[state=active]:bg-primary/20">
              <UserPlus className="h-4 w-4" />
              <span className="hidden sm:inline">Find</span>
            </TabsTrigger>
            <TabsTrigger value="duels" className="flex items-center gap-2 data-[state=active]:bg-primary/20">
              <Swords className="h-4 w-4" />
              <span className="hidden sm:inline">Duels</span>
              {streakDuels.filter(d => d.status === 'pending' && d.challenged_id === user.id).length > 0 && (
                <Badge variant="destructive" className="ml-1">
                  {streakDuels.filter(d => d.status === 'pending' && d.challenged_id === user.id).length}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Friends List */}
          <TabsContent value="friends" className="mt-4 space-y-4">
            {loading ? (
              <div className="space-y-3">
                {[...Array(3)].map((_, i) => (
                  <Skeleton key={i} className="h-20" />
                ))}
              </div>
            ) : friends.length === 0 ? (
              <Card className="border-border/50 bg-card/30">
                <CardContent className="py-16 text-center">
                  <Users className="h-16 w-16 mx-auto mb-4 opacity-30" />
                  <h3 className="text-xl font-semibold mb-2">No Friends Yet</h3>
                  <p className="text-muted-foreground mb-6">
                    Search for hunters to add as friends!
                  </p>
                  <Button onClick={() => setActiveTab('search')}>
                    Find Hunters
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {friends.map((friend) => (
                  <Card 
                    key={friend.id} 
                    className="border-border/50 bg-card/30 hover:border-primary/50 transition-colors cursor-pointer"
                    onClick={() => setSelectedFriend(friend)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 rounded-full bg-primary/20 flex items-center justify-center border-2 border-primary/30">
                            <span className="font-bold text-lg">{friend.hunter_name.charAt(0)}</span>
                          </div>
                          <div>
                            <h3 className="font-semibold">{friend.hunter_name}</h3>
                            <div className="flex items-center gap-2 text-sm text-muted-foreground">
                              <span>Lv. {friend.level}</span>
                              <span className={RANK_COLORS[friend.rank]}>{friend.rank}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              challengeToStreakDuel(friend.friend_id);
                            }}
                            className="border-orange-500/50 text-orange-400 hover:bg-orange-500/10"
                          >
                            <Swords className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmRemove(friend.id);
                            }}
                            className="text-muted-foreground hover:text-destructive"
                          >
                            <UserMinus className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Search Tab */}
          <TabsContent value="search" className="mt-4 space-y-4">
            <Card className="border-border/50 bg-card/30">
              <CardHeader>
                <CardTitle className="text-lg">Find Hunters</CardTitle>
                <CardDescription>Search by hunter name to send friend requests</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex gap-2 mb-4">
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Enter hunter name..."
                    className="bg-background/50"
                    onKeyDown={(e) => e.key === 'Enter' && searchHunters()}
                  />
                  <Button onClick={searchHunters} disabled={searching}>
                    <Search className="h-4 w-4 mr-2" />
                    Search
                  </Button>
                </div>

                {searchResults.length > 0 && (
                  <div className="space-y-2">
                    {searchResults.map((hunter) => {
                      const isFriend = friends.some(f => f.friend_id === hunter.user_id);
                      const isPending = sentRequests.includes(hunter.user_id);
                      
                      return (
                        <div 
                          key={hunter.user_id} 
                          className="flex items-center justify-between p-3 rounded-lg bg-background/30"
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-10 w-10 rounded-full bg-primary/20 flex items-center justify-center">
                              <span className="font-bold">{hunter.hunter_name.charAt(0)}</span>
                            </div>
                            <span className="font-medium">{hunter.hunter_name}</span>
                          </div>
                          {isFriend ? (
                            <Badge variant="secondary">Already Friends</Badge>
                          ) : isPending ? (
                            <Badge variant="outline">Request Sent</Badge>
                          ) : (
                            <Button
                              size="sm"
                              onClick={() => sendFriendRequest(hunter.user_id)}
                            >
                              <UserPlus className="h-4 w-4 mr-1" />
                              Add
                            </Button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Streak Duels Tab */}
          <TabsContent value="duels" className="mt-4 space-y-4">
            <Card className="border-border/50 bg-card/30">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Flame className="h-5 w-5 text-orange-400" />
                  Streak Duels
                </CardTitle>
                <CardDescription>
                  Challenge friends to 7-day streak battles!
                </CardDescription>
              </CardHeader>
              <CardContent>
                {streakDuels.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Swords className="h-12 w-12 mx-auto mb-3 opacity-30" />
                    <p>No active duels. Challenge a friend from your friends list!</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {streakDuels.map((duel) => {
                      const status = getDuelStatus(duel);
                      const isChallenger = duel.challenger_id === user.id;
                      const isPendingForMe = status === 'pending' && duel.challenged_id === user.id;
                      
                      return (
                        <div 
                          key={duel.id}
                          className={`p-4 rounded-lg border ${
                            status === 'active' 
                              ? 'border-orange-500/50 bg-orange-500/10' 
                              : status === 'pending'
                              ? 'border-yellow-500/50 bg-yellow-500/10'
                              : 'border-border/50 bg-background/30'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-3">
                            <div className="flex items-center gap-2">
                              <Swords className="h-5 w-5 text-orange-400" />
                              <span className="font-semibold">
                                {duel.challenger_name} vs {duel.challenged_name}
                              </span>
                            </div>
                            <Badge variant={
                              status === 'active' ? 'default' :
                              status === 'pending' ? 'secondary' :
                              status === 'completed' ? 'outline' : 'destructive'
                            }>
                              {status.toUpperCase()}
                            </Badge>
                          </div>

                          {status === 'active' && (
                            <div className="grid grid-cols-2 gap-4 mb-3">
                              <div className="text-center p-3 rounded-lg bg-background/30">
                                <p className="text-sm text-muted-foreground">{duel.challenger_name}</p>
                                <p className="text-2xl font-bold text-orange-400">
                                  {duel.challenger_streak}
                                  <Flame className="inline h-5 w-5 ml-1" />
                                </p>
                              </div>
                              <div className="text-center p-3 rounded-lg bg-background/30">
                                <p className="text-sm text-muted-foreground">{duel.challenged_name}</p>
                                <p className="text-2xl font-bold text-orange-400">
                                  {duel.challenged_streak}
                                  <Flame className="inline h-5 w-5 ml-1" />
                                </p>
                              </div>
                            </div>
                          )}

                          {status === 'completed' && (
                            <div className="flex items-center justify-center gap-2 py-2">
                              <Trophy className="h-5 w-5 text-yellow-400" />
                              <span className="font-semibold">Winner: {getDuelWinner(duel)}</span>
                            </div>
                          )}

                          {isPendingForMe && (
                            <div className="flex gap-2 mt-3">
                              <Button
                                size="sm"
                                onClick={() => respondToStreakDuel(duel.id, true)}
                                className="flex-1 bg-green-600 hover:bg-green-700"
                              >
                                Accept Challenge
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => respondToStreakDuel(duel.id, false)}
                                className="flex-1"
                              >
                                Decline
                              </Button>
                            </div>
                          )}

                          {status === 'active' && (
                            <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
                              <Clock className="h-4 w-4" />
                              Ends: {new Date(duel.ends_at).toLocaleDateString()}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>

      {/* Friend Profile Dialog */}
      <Dialog open={!!selectedFriend} onOpenChange={() => setSelectedFriend(null)}>
        <DialogContent className="border-primary/30 bg-card">
          <DialogHeader>
            <DialogTitle className="font-orbitron flex items-center gap-2">
              <Eye className="h-5 w-5 text-primary" />
              Hunter Profile
            </DialogTitle>
          </DialogHeader>
          {selectedFriend && (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-primary/20 flex items-center justify-center border-2 border-primary/50">
                  <span className="font-bold text-2xl">{selectedFriend.hunter_name.charAt(0)}</span>
                </div>
                <div>
                  <h3 className="text-xl font-bold">{selectedFriend.hunter_name}</h3>
                  <p className="text-muted-foreground">{selectedFriend.title}</p>
                </div>
              </div>
              
              <div className="grid grid-cols-3 gap-3">
                <div className="text-center p-3 rounded-lg bg-background/30">
                  <p className="text-sm text-muted-foreground">Level</p>
                  <p className="text-xl font-bold">{selectedFriend.level}</p>
                </div>
                <div className="text-center p-3 rounded-lg bg-background/30">
                  <p className="text-sm text-muted-foreground">Rank</p>
                  <p className={`text-xl font-bold ${RANK_COLORS[selectedFriend.rank]}`}>
                    {selectedFriend.rank.replace('-Rank', '')}
                  </p>
                </div>
                <div className="text-center p-3 rounded-lg bg-background/30">
                  <p className="text-sm text-muted-foreground">Power</p>
                  <p className="text-xl font-bold text-primary">{selectedFriend.power}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                if (selectedFriend) challengeToStreakDuel(selectedFriend.friend_id);
                setSelectedFriend(null);
              }}
              className="border-orange-500/50 text-orange-400 hover:bg-orange-500/10"
            >
              <Swords className="h-4 w-4 mr-2" />
              Challenge to Duel
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirm Remove Dialog */}
      <Dialog open={!!confirmRemove} onOpenChange={() => setConfirmRemove(null)}>
        <DialogContent className="border-destructive/30">
          <DialogHeader>
            <DialogTitle>Remove Friend?</DialogTitle>
            <DialogDescription>
              Are you sure you want to remove this friend? You can always add them back later.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmRemove(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (confirmRemove) removeFriend(confirmRemove);
                setConfirmRemove(null);
              }}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
};

export default Friends;
