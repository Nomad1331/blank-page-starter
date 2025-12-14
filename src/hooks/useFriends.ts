import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export interface Friend {
  id: string;
  friend_id: string;
  hunter_name: string;
  avatar: string;
  title: string;
  level: number;
  power: number;
  rank: string;
  is_public: boolean;
}

export interface FriendRequest {
  id: string;
  requester_id: string;
  requester_name: string;
  requester_avatar: string;
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  created_at: string;
}

export interface StreakDuel {
  id: string;
  challenger_id: string;
  challenged_id: string;
  challenger_name: string;
  challenged_name: string;
  challenger_streak: number;
  challenged_streak: number;
  status: string;
  starts_at: string;
  ends_at: string;
  winner_id: string | null;
  reward_pool: number;
  last_pool_update: string | null;
}

export const useFriends = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [friends, setFriends] = useState<Friend[]>([]);
  const [friendRequests, setFriendRequests] = useState<FriendRequest[]>([]);
  const [sentRequests, setSentRequests] = useState<string[]>([]);
  const [streakDuels, setStreakDuels] = useState<StreakDuel[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFriends = useCallback(async () => {
    if (!user) return;

    try {
      // Get accepted friendships where user is requester or addressee
      const { data: friendships, error } = await supabase
        .from('friendships')
        .select('*')
        .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
        .eq('status', 'accepted');

      if (error) throw error;

      const friendIds = (friendships || []).map(f => 
        f.requester_id === user.id ? f.addressee_id : f.requester_id
      );

      if (friendIds.length === 0) {
        setFriends([]);
        return;
      }

      // Fetch friend profiles
      const friendsData = await Promise.all(
        friendIds.map(async (friendId) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('*')
            .eq('user_id', friendId)
            .maybeSingle();

          const { data: stats } = await supabase
            .from('player_stats')
            .select('level, strength, agility, intelligence, vitality, sense, rank')
            .eq('user_id', friendId)
            .maybeSingle();

          const power = stats 
            ? stats.strength + stats.agility + stats.intelligence + stats.vitality + stats.sense
            : 0;

          const friendship = friendships?.find(f => 
            f.requester_id === friendId || f.addressee_id === friendId
          );

          return {
            id: friendship?.id || '',
            friend_id: friendId,
            hunter_name: profile?.hunter_name || 'Unknown',
            avatar: profile?.avatar || 'default',
            title: profile?.title || 'Hunter',
            level: stats?.level || 1,
            power,
            rank: stats?.rank || 'E-Rank',
            is_public: profile?.is_public ?? true,
          } as Friend;
        })
      );

      setFriends(friendsData);
    } catch (error: any) {
      console.error('Error fetching friends:', error);
    }
  }, [user]);

  const fetchFriendRequests = useCallback(async () => {
    if (!user) return;

    try {
      // Incoming requests
      const { data: incoming, error } = await supabase
        .from('friendships')
        .select('*')
        .eq('addressee_id', user.id)
        .eq('status', 'pending');

      if (error) throw error;

      const requestsWithNames = await Promise.all(
        (incoming || []).map(async (req) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('hunter_name, avatar')
            .eq('user_id', req.requester_id)
            .maybeSingle();

          return {
            id: req.id,
            requester_id: req.requester_id,
            requester_name: profile?.hunter_name || 'Unknown',
            requester_avatar: profile?.avatar || 'default',
            status: req.status,
            created_at: req.created_at,
          } as FriendRequest;
        })
      );

      setFriendRequests(requestsWithNames);

      // Sent requests (to track who we've already sent to)
      const { data: sent } = await supabase
        .from('friendships')
        .select('addressee_id')
        .eq('requester_id', user.id)
        .eq('status', 'pending');

      setSentRequests((sent || []).map(s => s.addressee_id));
    } catch (error: any) {
      console.error('Error fetching friend requests:', error);
    }
  }, [user]);

  const fetchStreakDuels = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('streak_duels')
        .select('*')
        .or(`challenger_id.eq.${user.id},challenged_id.eq.${user.id}`)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const duelsWithNames = await Promise.all(
        (data || []).map(async (duel) => {
          const { data: challenger } = await supabase
            .from('profiles')
            .select('hunter_name')
            .eq('user_id', duel.challenger_id)
            .maybeSingle();

          const { data: challenged } = await supabase
            .from('profiles')
            .select('hunter_name')
            .eq('user_id', duel.challenged_id)
            .maybeSingle();

          return {
            ...duel,
            challenger_name: challenger?.hunter_name || 'Unknown',
            challenged_name: challenged?.hunter_name || 'Unknown',
          } as StreakDuel;
        })
      );

      setStreakDuels(duelsWithNames);
    } catch (error: any) {
      console.error('Error fetching streak duels:', error);
    }
  }, [user]);

  const sendFriendRequest = async (targetUserId: string) => {
    if (!user) return false;

    try {
      // Check if already friends or request pending
      const { data: existing } = await supabase
        .from('friendships')
        .select('id, status')
        .or(`and(requester_id.eq.${user.id},addressee_id.eq.${targetUserId}),and(requester_id.eq.${targetUserId},addressee_id.eq.${user.id})`)
        .maybeSingle();

      if (existing) {
        if (existing.status === 'accepted') {
          toast({ title: "Already Friends", description: "You're already friends with this hunter!" });
        } else if (existing.status === 'pending') {
          toast({ title: "Request Pending", description: "A friend request is already pending." });
        }
        return false;
      }

      const { error } = await supabase
        .from('friendships')
        .insert({
          requester_id: user.id,
          addressee_id: targetUserId,
          status: 'pending',
        });

      if (error) throw error;

      toast({ title: "Request Sent!", description: "Friend request sent successfully." });
      await fetchFriendRequests();
      return true;
    } catch (error: any) {
      toast({ variant: "destructive", title: "Failed", description: error.message });
      return false;
    }
  };

  const acceptFriendRequest = async (requestId: string) => {
    if (!user) return false;

    try {
      const { error } = await supabase
        .from('friendships')
        .update({ status: 'accepted', updated_at: new Date().toISOString() })
        .eq('id', requestId);

      if (error) throw error;

      toast({ title: "Friend Added!", description: "You're now friends!" });
      await Promise.all([fetchFriends(), fetchFriendRequests()]);
      return true;
    } catch (error: any) {
      toast({ variant: "destructive", title: "Failed", description: error.message });
      return false;
    }
  };

  const declineFriendRequest = async (requestId: string) => {
    if (!user) return false;

    try {
      const { error } = await supabase
        .from('friendships')
        .update({ status: 'declined', updated_at: new Date().toISOString() })
        .eq('id', requestId);

      if (error) throw error;

      toast({ title: "Request Declined" });
      await fetchFriendRequests();
      return true;
    } catch (error: any) {
      toast({ variant: "destructive", title: "Failed", description: error.message });
      return false;
    }
  };

  const removeFriend = async (friendshipId: string) => {
    if (!user) return false;

    try {
      const { error } = await supabase
        .from('friendships')
        .delete()
        .eq('id', friendshipId);

      if (error) throw error;

      toast({ title: "Friend Removed" });
      await fetchFriends();
      return true;
    } catch (error: any) {
      toast({ variant: "destructive", title: "Failed", description: error.message });
      return false;
    }
  };

  const challengeToStreakDuel = async (friendId: string) => {
    if (!user) return false;

    try {
      // Check for existing active duel
      const { data: existing } = await supabase
        .from('streak_duels')
        .select('id')
        .or(`and(challenger_id.eq.${user.id},challenged_id.eq.${friendId}),and(challenger_id.eq.${friendId},challenged_id.eq.${user.id})`)
        .in('status', ['pending', 'active'])
        .maybeSingle();

      if (existing) {
        toast({ title: "Duel Exists", description: "You already have an active duel with this hunter!" });
        return false;
      }

      const { error } = await supabase
        .from('streak_duels')
        .insert({
          challenger_id: user.id,
          challenged_id: friendId,
          status: 'pending',
        });

      if (error) throw error;

      toast({ title: "Challenge Sent!", description: "Streak duel challenge sent!" });
      await fetchStreakDuels();
      return true;
    } catch (error: any) {
      toast({ variant: "destructive", title: "Failed", description: error.message });
      return false;
    }
  };

  const respondToStreakDuel = async (duelId: string, accept: boolean) => {
    if (!user) return false;

    try {
      const startDate = new Date();
      const { error } = await supabase
        .from('streak_duels')
        .update({ 
          status: accept ? 'active' : 'declined',
          starts_at: accept ? startDate.toISOString() : undefined,
          ends_at: undefined, // No end date - duel continues until someone breaks streak
          reward_pool: 10, // Starting pool
          last_pool_update: accept ? startDate.toISOString().split('T')[0] : undefined,
        })
        .eq('id', duelId);

      if (error) throw error;

      toast({ 
        title: accept ? "Duel Accepted!" : "Duel Declined",
        description: accept ? "First to break their streak loses! Reward pool grows by 3 XP daily." : "Duel has been declined."
      });
      await fetchStreakDuels();
      return true;
    } catch (error: any) {
      toast({ variant: "destructive", title: "Failed", description: error.message });
      return false;
    }
  };

  // Report streak break - loser reports, winner gets XP
  const reportStreakBreak = async (duelId: string) => {
    if (!user) return false;

    try {
      const duel = streakDuels.find(d => d.id === duelId);
      if (!duel || duel.status !== 'active') {
        toast({ variant: "destructive", title: "Error", description: "Duel not found or not active." });
        return false;
      }

      // Calculate days since start and update reward pool
      const startDate = new Date(duel.starts_at);
      const today = new Date();
      const daysDiff = Math.floor((today.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
      const finalRewardPool = 10 + (daysDiff * 3);

      // The person reporting is the loser, the other is the winner
      const winnerId = user.id === duel.challenger_id ? duel.challenged_id : duel.challenger_id;

      const { error: updateError } = await supabase
        .from('streak_duels')
        .update({
          status: 'completed',
          winner_id: winnerId,
          reward_pool: finalRewardPool,
        })
        .eq('id', duelId);

      if (updateError) throw updateError;

      // Award XP to winner
      const { error: xpError } = await supabase.rpc('add_player_xp', {
        _user_id: winnerId,
        _xp_amount: finalRewardPool,
      });

      if (xpError) console.error('Failed to award XP:', xpError);

      toast({ 
        title: "Streak Broken!", 
        description: `You lost the duel. Your opponent wins ${finalRewardPool} XP!`
      });
      await fetchStreakDuels();
      return true;
    } catch (error: any) {
      toast({ variant: "destructive", title: "Failed", description: error.message });
      return false;
    }
  };

  useEffect(() => {
    if (user) {
      setLoading(true);
      Promise.all([fetchFriends(), fetchFriendRequests(), fetchStreakDuels()])
        .finally(() => setLoading(false));
    }
  }, [user, fetchFriends, fetchFriendRequests, fetchStreakDuels]);

  return {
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
    reportStreakBreak,
    refetch: () => Promise.all([fetchFriends(), fetchFriendRequests(), fetchStreakDuels()]),
  };
};
