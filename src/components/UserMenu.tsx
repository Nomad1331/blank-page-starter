import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { useCloudSync } from '@/hooks/useCloudSync';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { User, LogOut, Globe, Lock, Cloud, CloudOff, KeyRound } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { ChangePasswordModal } from './ChangePasswordModal';

export const UserMenu = () => {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();
  const { cloudProfile, setProfilePublic, migrateLocalToCloud, syncing } = useCloudSync();
  const { toast } = useToast();
  const [isOpen, setIsOpen] = useState(false);
  const [passwordModalOpen, setPasswordModalOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    toast({
      title: "Signed Out",
      description: "You have been logged out of the system.",
    });
    navigate('/');
  };

  const handleMigrateData = async () => {
    const success = await migrateLocalToCloud();
    if (success) {
      setIsOpen(false);
    }
  };

  if (!user) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="border-primary/30 hover:border-primary/50"
        onClick={() => navigate('/auth')}
      >
        <User className="h-4 w-4 mr-2" />
        Sign In
      </Button>
    );
  }

  const initials = cloudProfile?.hunter_name 
    ? cloudProfile.hunter_name.slice(0, 2).toUpperCase()
    : user.email?.slice(0, 2).toUpperCase() || 'HU';

  return (
    <>
      <DropdownMenu open={isOpen} onOpenChange={setIsOpen}>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" className="relative h-9 w-9 rounded-full border border-primary/30">
            <Avatar className="h-8 w-8">
              <AvatarFallback className="bg-primary/20 text-primary text-xs font-bold">
                {initials}
              </AvatarFallback>
            </Avatar>
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent className="w-56" align="end" forceMount>
          <DropdownMenuLabel className="font-normal">
            <div className="flex flex-col space-y-1">
              <p className="text-sm font-medium leading-none">
                {cloudProfile?.hunter_name || 'Hunter'}
              </p>
              <p className="text-xs leading-none text-muted-foreground">
                {user.email}
              </p>
            </div>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          
          {/* Privacy Toggle */}
          <div className="flex items-center justify-between px-2 py-2">
            <div className="flex items-center gap-2">
              {cloudProfile?.is_public ? (
                <Globe className="h-4 w-4 text-primary" />
              ) : (
                <Lock className="h-4 w-4 text-muted-foreground" />
              )}
              <span className="text-sm">Public Profile</span>
            </div>
            <Switch
              checked={cloudProfile?.is_public ?? true}
              onCheckedChange={(checked) => setProfilePublic(checked)}
            />
          </div>

          <DropdownMenuSeparator />

          {/* Sync Data */}
          <DropdownMenuItem onClick={handleMigrateData} disabled={syncing}>
            {syncing ? (
              <CloudOff className="h-4 w-4 mr-2 animate-pulse" />
            ) : (
              <Cloud className="h-4 w-4 mr-2" />
            )}
            {syncing ? 'Syncing...' : 'Sync Local Progress'}
          </DropdownMenuItem>

          {/* Change Password */}
          <DropdownMenuItem onClick={() => { setPasswordModalOpen(true); setIsOpen(false); }}>
            <KeyRound className="h-4 w-4 mr-2" />
            Change Password
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem onClick={handleSignOut} className="text-destructive focus:text-destructive">
            <LogOut className="h-4 w-4 mr-2" />
            Sign Out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ChangePasswordModal open={passwordModalOpen} onOpenChange={setPasswordModalOpen} />
    </>
  );
};
