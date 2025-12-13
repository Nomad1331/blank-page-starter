import { useState, useEffect, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';

export interface Guild {
  id: string;
  name: string;
  description: string | null;
  emblem: string;
  access_type: 'public' | 'private' | 'invite_only';
  max_members: number;
  master_id: string;
  total_power: number;
  weekly_xp: number;
  created_at: string;
  member_count?: number;
  master_name?: string;
}

export interface GuildMember {
  id: string;
  guild_id: string;
  user_id: string;
  role: 'guild_master' | 'vice_master' | 'elite' | 'member';
  joined_at: string;
  contribution_xp: number;
  hunter_name?: string;
  level?: number;
  power?: number;
}

export interface GuildMessage {
  id: string;
  guild_id: string;
  user_id: string;
  message: string;
  created_at: string;
  sender_name?: string;
}

export interface GuildInvite {
  id: string;
  guild_id: string;
  inviter_id: string;
  invitee_id: string;
  status: 'pending' | 'accepted' | 'declined';
  created_at: string;
  expires_at: string;
  guild_name?: string;
  inviter_name?: string;
}

export const useGuilds = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [guilds, setGuilds] = useState<Guild[]>([]);
  const [myGuild, setMyGuild] = useState<Guild | null>(null);
  const [myMembership, setMyMembership] = useState<GuildMember | null>(null);
  const [guildMembers, setGuildMembers] = useState<GuildMember[]>([]);
  const [guildMessages, setGuildMessages] = useState<GuildMessage[]>([]);
  const [myInvites, setMyInvites] = useState<GuildInvite[]>([]);
  const [loading, setLoading] = useState(true);

  // Fetch all public guilds
  const fetchGuilds = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('guilds')
        .select('*')
        .order('total_power', { ascending: false });

      if (error) throw error;

      // Get member counts for each guild
      const guildsWithCounts = await Promise.all(
        (data || []).map(async (guild) => {
          const { count } = await supabase
            .from('guild_members')
            .select('*', { count: 'exact', head: true })
            .eq('guild_id', guild.id);

          // Get master name
          const { data: profile } = await supabase
            .from('profiles')
            .select('hunter_name')
            .eq('user_id', guild.master_id)
            .maybeSingle();

          return {
            ...guild,
            member_count: count || 0,
            master_name: profile?.hunter_name || 'Unknown',
          } as Guild;
        })
      );

      setGuilds(guildsWithCounts);
    } catch (error: any) {
      console.error('Error fetching guilds:', error);
    }
  }, []);

  // Fetch user's guild membership
  const fetchMyGuild = useCallback(async () => {
    if (!user) {
      setMyGuild(null);
      setMyMembership(null);
      return;
    }

    try {
      const { data: membership, error: memberError } = await supabase
        .from('guild_members')
        .select('*')
        .eq('user_id', user.id)
        .maybeSingle();

      if (memberError) throw memberError;

      if (membership) {
        setMyMembership(membership as GuildMember);

        const { data: guild, error: guildError } = await supabase
          .from('guilds')
          .select('*')
          .eq('id', membership.guild_id)
          .single();

        if (guildError) throw guildError;
        setMyGuild(guild as Guild);

        // Fetch guild members
        await fetchGuildMembers(membership.guild_id);
      } else {
        setMyMembership(null);
        setMyGuild(null);
      }
    } catch (error: any) {
      console.error('Error fetching my guild:', error);
    }
  }, [user]);

  // Fetch guild members
  const fetchGuildMembers = async (guildId: string) => {
    try {
      const { data: members, error } = await supabase
        .from('guild_members')
        .select('*')
        .eq('guild_id', guildId)
        .order('role');

      if (error) throw error;

      // Get profile and stats for each member
      const membersWithDetails = await Promise.all(
        (members || []).map(async (member) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('hunter_name')
            .eq('user_id', member.user_id)
            .maybeSingle();

          const { data: stats } = await supabase
            .from('player_stats')
            .select('level, strength, agility, intelligence, vitality, sense')
            .eq('user_id', member.user_id)
            .maybeSingle();

          const power = stats
            ? stats.strength + stats.agility + stats.intelligence + stats.vitality + stats.sense
            : 0;

          return {
            ...member,
            hunter_name: profile?.hunter_name || 'Unknown',
            level: stats?.level || 1,
            power,
          } as GuildMember;
        })
      );

      setGuildMembers(membersWithDetails);
    } catch (error: any) {
      console.error('Error fetching guild members:', error);
    }
  };

  // Fetch guild messages
  const fetchGuildMessages = useCallback(async (guildId: string) => {
    try {
      const { data, error } = await supabase
        .from('guild_messages')
        .select('*')
        .eq('guild_id', guildId)
        .order('created_at', { ascending: true })
        .limit(100);

      if (error) throw error;

      // Get sender names
      const messagesWithNames = await Promise.all(
        (data || []).map(async (msg) => {
          const { data: profile } = await supabase
            .from('profiles')
            .select('hunter_name')
            .eq('user_id', msg.user_id)
            .maybeSingle();

          return {
            ...msg,
            sender_name: profile?.hunter_name || 'Unknown',
          } as GuildMessage;
        })
      );

      setGuildMessages(messagesWithNames);
    } catch (error: any) {
      console.error('Error fetching messages:', error);
    }
  }, []);

  // Fetch user's invites
  const fetchMyInvites = useCallback(async () => {
    if (!user) return;

    try {
      const { data, error } = await supabase
        .from('guild_invites')
        .select('*')
        .eq('invitee_id', user.id)
        .eq('status', 'pending');

      if (error) throw error;

      // Get guild names and inviter names
      const invitesWithDetails = await Promise.all(
        (data || []).map(async (invite) => {
          const { data: guild } = await supabase
            .from('guilds')
            .select('name')
            .eq('id', invite.guild_id)
            .maybeSingle();

          const { data: inviter } = await supabase
            .from('profiles')
            .select('hunter_name')
            .eq('user_id', invite.inviter_id)
            .maybeSingle();

          return {
            ...invite,
            guild_name: guild?.name || 'Unknown Guild',
            inviter_name: inviter?.hunter_name || 'Unknown',
          } as GuildInvite;
        })
      );

      setMyInvites(invitesWithDetails);
    } catch (error: any) {
      console.error('Error fetching invites:', error);
    }
  }, [user]);

  // Create a guild
  const createGuild = async (name: string, description: string, accessType: 'public' | 'private' | 'invite_only') => {
    if (!user) return false;

    try {
      // Check if user is already in a guild
      if (myGuild) {
        toast({
          variant: "destructive",
          title: "Already in a Guild",
          description: "Leave your current guild before creating a new one.",
        });
        return false;
      }

      const { data: guild, error: guildError } = await supabase
        .from('guilds')
        .insert({
          name,
          description,
          access_type: accessType,
          master_id: user.id,
        })
        .select()
        .single();

      if (guildError) throw guildError;

      // Add creator as guild master
      const { error: memberError } = await supabase
        .from('guild_members')
        .insert({
          guild_id: guild.id,
          user_id: user.id,
          role: 'guild_master',
        });

      if (memberError) throw memberError;

      toast({
        title: "Guild Created!",
        description: `${name} has been established. Lead your hunters to glory!`,
      });

      await fetchMyGuild();
      await fetchGuilds();
      return true;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Creation Failed",
        description: error.message || "Failed to create guild.",
      });
      return false;
    }
  };

  // Join a guild
  const joinGuild = async (guildId: string) => {
    if (!user) return false;

    try {
      if (myGuild) {
        toast({
          variant: "destructive",
          title: "Already in a Guild",
          description: "Leave your current guild first.",
        });
        return false;
      }

      const { error } = await supabase
        .from('guild_members')
        .insert({
          guild_id: guildId,
          user_id: user.id,
          role: 'member',
        });

      if (error) throw error;

      toast({
        title: "Joined Guild!",
        description: "Welcome to your new guild!",
      });

      await fetchMyGuild();
      await fetchGuilds();
      return true;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Join Failed",
        description: error.message || "Failed to join guild.",
      });
      return false;
    }
  };

  // Leave guild
  const leaveGuild = async () => {
    if (!user || !myMembership) return false;

    try {
      if (myMembership.role === 'guild_master') {
        toast({
          variant: "destructive",
          title: "Cannot Leave",
          description: "Transfer leadership or disband the guild first.",
        });
        return false;
      }

      const { error } = await supabase
        .from('guild_members')
        .delete()
        .eq('user_id', user.id);

      if (error) throw error;

      toast({
        title: "Left Guild",
        description: "You have left the guild.",
      });

      setMyGuild(null);
      setMyMembership(null);
      setGuildMembers([]);
      await fetchGuilds();
      return true;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Leave Failed",
        description: error.message || "Failed to leave guild.",
      });
      return false;
    }
  };

  // Disband guild
  const disbandGuild = async () => {
    if (!user || !myGuild || myMembership?.role !== 'guild_master') return false;

    try {
      const { error } = await supabase
        .from('guilds')
        .delete()
        .eq('id', myGuild.id);

      if (error) throw error;

      toast({
        title: "Guild Disbanded",
        description: "The guild has been dissolved.",
      });

      setMyGuild(null);
      setMyMembership(null);
      setGuildMembers([]);
      await fetchGuilds();
      return true;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Disband Failed",
        description: error.message || "Failed to disband guild.",
      });
      return false;
    }
  };

  // Send message
  const sendMessage = async (message: string) => {
    if (!user || !myGuild) return false;

    try {
      const { error } = await supabase
        .from('guild_messages')
        .insert({
          guild_id: myGuild.id,
          user_id: user.id,
          message,
        });

      if (error) throw error;
      return true;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Send Failed",
        description: error.message || "Failed to send message.",
      });
      return false;
    }
  };

  // Accept invite
  const acceptInvite = async (inviteId: string, guildId: string) => {
    if (!user) return false;

    try {
      // Update invite status
      await supabase
        .from('guild_invites')
        .update({ status: 'accepted' })
        .eq('id', inviteId);

      // Join the guild
      const success = await joinGuild(guildId);
      if (success) {
        await fetchMyInvites();
      }
      return success;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Accept Failed",
        description: error.message || "Failed to accept invite.",
      });
      return false;
    }
  };

  // Decline invite
  const declineInvite = async (inviteId: string) => {
    if (!user) return false;

    try {
      await supabase
        .from('guild_invites')
        .update({ status: 'declined' })
        .eq('id', inviteId);

      await fetchMyInvites();
      return true;
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Decline Failed",
        description: error.message || "Failed to decline invite.",
      });
      return false;
    }
  };

  // Set up realtime subscription for messages
  useEffect(() => {
    if (!myGuild) return;

    const channel = supabase
      .channel('guild-messages')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'guild_messages',
          filter: `guild_id=eq.${myGuild.id}`,
        },
        async (payload) => {
          const newMessage = payload.new as GuildMessage;
          
          // Get sender name
          const { data: profile } = await supabase
            .from('profiles')
            .select('hunter_name')
            .eq('user_id', newMessage.user_id)
            .maybeSingle();

          setGuildMessages((prev) => [
            ...prev,
            { ...newMessage, sender_name: profile?.hunter_name || 'Unknown' },
          ]);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [myGuild?.id]);

  // Initial fetch
  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchGuilds(), fetchMyGuild(), fetchMyInvites()]);
      setLoading(false);
    };
    init();
  }, [user, fetchGuilds, fetchMyGuild, fetchMyInvites]);

  // Fetch messages when guild changes
  useEffect(() => {
    if (myGuild) {
      fetchGuildMessages(myGuild.id);
    }
  }, [myGuild?.id, fetchGuildMessages]);

  return {
    guilds,
    myGuild,
    myMembership,
    guildMembers,
    guildMessages,
    myInvites,
    loading,
    createGuild,
    joinGuild,
    leaveGuild,
    disbandGuild,
    sendMessage,
    acceptInvite,
    declineInvite,
    refreshGuilds: fetchGuilds,
    refreshMyGuild: fetchMyGuild,
  };
};
